/* catalogo.js
   Catálogo dinámico, filtros, carrito en localStorage
   - carga productos desde assets/data/productos.json
   - render productos y featured/ofertas
   - filtros: categoría, marca, búsqueda, rango precio
   - carrito: add/remove, persist en localStorage
   - checkout: abrir WhatsApp con resumen (owner WA en config)
*/

(() => {
  const CONFIG = {
    PRODUCTS_JSON: "assets/data/productos.json",
    OWNER_WA: "51999999999" // reemplaza por el número real sin + ni guiones
  };

  // Estado
  let PRODUCTS = [];
  let FILTERS = { category: "all", brand: "all", minPrice: 0, maxPrice: Infinity, q: "" };
  let CART = JSON.parse(localStorage.getItem("la_cart_v1") || "[]");
  const $ = sel => document.querySelector(sel);
  const $$ = sel => Array.from(document.querySelectorAll(sel));

  // Helpers
  const fmt = n => `S/. ${Number(n).toFixed(2)}`;
  const avg = arr => {
    if(!Array.isArray(arr) || arr.length === 0) return 0;
    const s = arr.reduce((a,b)=>a+Number(b),0);
    return +(s / arr.length);
  };

  // Renderers
  function renderProducts(list) {
    const root = $("#lista-productos");
    if(!root) return;
    root.innerHTML = "";
    if(list.length === 0) {
      root.innerHTML = `<p>No hay productos que coincidan.</p>`;
      return;
    }
    const frag = document.createDocumentFragment();
    list.forEach(p => {
      const card = document.createElement("article");
      card.className = "card";
      card.innerHTML = `
        <img src="${p.imagen}" alt="${p.nombre}" loading="lazy" width="480" height="320"/>
        <div class="card-body">
          <h4>${p.nombre}</h4>
          <div class="meta">
            <div class="stars" aria-label="Valoración ${avg(p.ratings).toFixed(1)} de 5">
              ${renderStars(avg(p.ratings))}
              <small>${avg(p.ratings).toFixed(1)}</small>
            </div>
            <div class="price">${fmt(p.precio_descuento)} ${p.precio>p.precio_descuento?`<del>${fmt(p.precio)}</del>`:""}</div>
          </div>
          <p class="muted small">${p.marca} • ${p.categoria}</p>
          <div class="card-actions">
            <button class="btn-ghost details" data-id="${p.id}">Detalles</button>
            <button class="btn-primary add" data-id="${p.id}">Agregar</button>
          </div>
        </div>
      `;
      frag.appendChild(card);
    });
    root.appendChild(frag);
    // attach events
    $$(".add").forEach(b => b.addEventListener("click", e => addToCart(Number(e.currentTarget.dataset.id))));
    $$(".details").forEach(b => b.addEventListener("click", e => showDetails(Number(e.currentTarget.dataset.id))));
  }

  function renderStars(r) {
    const full = Math.round(r);
    let out = "";
    for(let i=1;i<=5;i++){
      out += i<=full ? "★" : "☆";
    }
    return out;
  }

  // Filters
  function applyFilters() {
    let list = PRODUCTS.slice();
    if(FILTERS.category !== "all") list = list.filter(p => p.categoria === FILTERS.category);
    if(FILTERS.brand !== "all") list = list.filter(p => p.marca === FILTERS.brand);
    list = list.filter(p => p.precio_descuento >= FILTERS.minPrice && p.precio_descuento <= FILTERS.maxPrice);
    if(FILTERS.q) list = list.filter(p => p.nombre.toLowerCase().includes(FILTERS.q.toLowerCase()));
    renderProducts(list);
  }

  function populateFilterControls() {
    // categories
    const cats = Array.from(new Set(PRODUCTS.map(p=>p.categoria)));
    const brands = Array.from(new Set(PRODUCTS.map(p=>p.marca)));
    const catSel = document.getElementById("filter-category");
    const brandSel = document.getElementById("filter-brand");
    if(catSel) {
      catSel.innerHTML = `<option value="all">Todas</option>` + cats.map(c=>`<option value="${c}">${c}</option>`).join("");
      catSel.addEventListener("change", e => { FILTERS.category = e.target.value; applyFilters(); });
    }
    if(brandSel) {
      brandSel.innerHTML = `<option value="all">Todas</option>` + brands.map(b=>`<option value="${b}">${b}</option>`).join("");
      brandSel.addEventListener("change", e => { FILTERS.brand = e.target.value; applyFilters(); });
    }
    const q = document.getElementById("filter-q");
    if(q) q.addEventListener("input", e=>{ FILTERS.q = e.target.value; applyFilters(); });

    const min = document.getElementById("filter-min");
    const max = document.getElementById("filter-max");
    if(min) min.addEventListener("input", e=>{ FILTERS.minPrice = Number(e.target.value || 0); applyFilters(); });
    if(max) max.addEventListener("input", e=>{ FILTERS.maxPrice = Number(e.target.value || Infinity); applyFilters(); });

    document.getElementById("clear-filters")?.addEventListener("click", ()=> {
      FILTERS = { category: "all", brand: "all", minPrice: 0, maxPrice: Infinity, q: "" };
      if(catSel) catSel.value = "all";
      if(brandSel) brandSel.value = "all";
      if(q) q.value = "";
      if(min) min.value = "";
      if(max) max.value = "";
      applyFilters();
    });
  }

  // Cart
  function saveCart(){ localStorage.setItem("la_cart_v1", JSON.stringify(CART)); updateCartBadge(); }
  function updateCartBadge(){
    const count = CART.reduce((s,i)=>s+i.qty,0);
    const btn = document.getElementById("carrito-btn");
    if(btn) btn.textContent = `🛒 (${count})`;
  }
  function addToCart(id){
    const p = PRODUCTS.find(x=>x.id===id);
    if(!p) return alert("Producto no encontrado");
    if(p.stock <= 0) return alert("Producto sin stock");
    const item = CART.find(i=>i.id===id);
    if(item) item.qty += 1; else CART.push({ id: p.id, nombre: p.nombre, price: p.precio_descuento, qty: 1 });
    saveCart();
    toast("Añadido al carrito");
  }
  function showCartModal(){
    const overlay = document.createElement("div");
    overlay.style = "position:fixed;inset:0;background:rgba(0,0,0,0.6);display:flex;align-items:center;justify-content:center;z-index:9999";
    const box = document.createElement("div");
    box.style = "background:#fff;color:#111;padding:18px;border-radius:12px;max-width:720px;width:95%;max-height:80vh;overflow:auto";
    let html = `<h3>Tu carrito</h3><div style="margin-top:12px">`;
    if(CART.length===0) html += "<p>Carrito vacío</p>";
    else {
      CART.forEach(it => {
        const subtotal = (it.price * it.qty).toFixed(2);
        html += `<div style="display:flex;justify-content:space-between;padding:10px 0;border-bottom:1px solid #eee">
          <div><strong>${it.nombre}</strong><br><small>Cantidad: ${it.qty}</small></div>
          <div>${fmt(subtotal)}</div>
        </div>`;
      });
      const total = CART.reduce((s,i)=>s+i.price*i.qty,0);
      html += `</div><p style="text-align:right;margin-top:12px"><strong>Total: ${fmt(total)}</strong></p>`;
      html += `<div style="display:flex;gap:8px;margin-top:12px"><button id="checkout-wa" class="btn-primary">Pedir por WhatsApp</button><button id="clear-cart" class="btn-ghost">Limpiar</button></div>`;
    }
    html += `<div style="text-align:right;margin-top:10px"><button id="close-cart" class="btn-ghost">Cerrar</button></div>`;
    box.innerHTML = html;
    overlay.appendChild(box);
    document.body.appendChild(overlay);
    document.getElementById("close-cart").onclick = ()=>overlay.remove();
    document.getElementById("clear-cart")?.addEventListener("click", ()=>{ CART = []; saveCart(); overlay.remove(); toast("Carrito limpiado") });
    document.getElementById("checkout-wa")?.addEventListener("click", ()=>{ checkoutToWhatsApp(); overlay.remove(); });
  }
  function checkoutToWhatsApp(){
    if(CART.length===0) return alert("Carrito vacío");
    let text = "Hola, quiero hacer un pedido:%0A";
    CART.forEach(i => {
      text += `- ${i.qty} x ${i.nombre} — ${fmt(i.price)}%0A`;
    });
    const total = CART.reduce((s,i)=>s+i.price*i.qty,0);
    text += `%0ATotal: ${fmt(total)}%0AMi nombre: %0ADirección: %0AGracias`;
    const url = `https://wa.me/${CONFIG.OWNER_WA}?text=${text}`;
    window.open(url, "_blank");
  }

  // Details modal
  function showDetails(id){
    const p = PRODUCTS.find(x=>x.id===id);
    if(!p) return;
    const overlay = document.createElement("div");
    overlay.style = "position:fixed;inset:0;background:rgba(0,0,0,0.6);display:flex;align-items:center;justify-content:center;z-index:9999";
    const box = document.createElement("div");
    box.style = "background:#fff;color:#111;padding:18px;border-radius:12px;max-width:720px;width:95%;max-height:80vh;overflow:auto";
    box.innerHTML = `
      <h3>${p.nombre}</h3>
      <img src="${p.imagen}" alt="${p.nombre}" style="width:100%;max-height:320px;object-fit:cover;border-radius:8px;margin:10px 0"/>
      <p><strong>Marca:</strong> ${p.marca} • <strong>Categoría:</strong> ${p.categoria}</p>
      <p><strong>Precio:</strong> ${fmt(p.precio_descuento)} ${p.precio>p.precio_descuento?`<del>${fmt(p.precio)}</del>`:""}</p>
      <p><strong>Stock:</strong> ${p.stock}</p>
      <p>${p.descripcion || "Descripción breve del producto."}</p>
      <div style="display:flex;gap:8px;margin-top:12px"><button id="add-from-details" class="btn-primary">Agregar al carrito</button><button id="close-det" class="btn-ghost">Cerrar</button></div>
    `;
    overlay.appendChild(box);
    document.body.appendChild(overlay);
    document.getElementById("close-det").onclick = ()=>overlay.remove();
    document.getElementById("add-from-details").onclick = ()=>{ addToCart(p.id); overlay.remove(); };
  }

  // Toast
  function toast(msg, t=1600){
    const el = document.createElement("div");
    el.textContent = msg;
    el.style = "position:fixed;right:18px;bottom:18px;background:#111;color:#fff;padding:10px 14px;border-radius:10px;z-index:99999";
    document.body.appendChild(el);
    setTimeout(()=>el.remove(), t);
  }

  // Featured / ofertas render
  function renderFeaturedAndOffers() {
    const featRoot = document.querySelector(".featured");
    if(featRoot){
      const ofertas = PRODUCTS.filter(p=>p.es_oferta).slice(0,3);
      featRoot.innerHTML = "";
      ofertas.forEach(o=>{
        const div = document.createElement("div");
        div.className = "mini-card";
        div.innerHTML = `<img src="${o.imagen}" alt="${o.nombre}" style="width:100%;height:110px;object-fit:cover;border-radius:8px"/><p class="small"><strong>${o.nombre}</strong></p><p class="muted small">${fmt(o.precio_descuento)}</p>`;
        featRoot.appendChild(div);
      });
    }
  }

  // Init
  function init() {
    fetch(CONFIG.PRODUCTS_JSON).then(r=>{
      if(!r.ok) throw new Error("No se pudo cargar productos");
      return r.json();
    }).then(data=>{
      PRODUCTS = data;
      renderProducts(PRODUCTS);
      populateFilterControls();
      renderFeaturedAndOffers();
      updateCartBadge();
      setupUIHooks();
      startFlashCountdownIfExists();
    }).catch(err => {
      console.error(err);
      const root = $("#lista-productos");
      if(root) root.innerHTML = "<p>Error cargando productos.</p>";
    });
  }

  // small UI hooks
  function setupUIHooks(){
    document.getElementById("carrito-btn")?.addEventListener("click", ()=> showCartModal());
  }

  // Countdown for offers (24h from now)
  function startFlashCountdownIfExists(hours=24){
    const el = document.querySelector(".countdown");
    if(!el) return;
    const target = new Date(Date.now() + hours*3600000);
    function tick(){
      const diff = target - new Date();
      if(diff<=0){ el.textContent = "00:00:00"; return; }
      const h = String(Math.floor(diff/3600000)).padStart(2,"0");
      const m = String(Math.floor((diff%3600000)/60000)).padStart(2,"0");
      const s = String(Math.floor((diff%60000)/1000)).padStart(2,"0");
      el.textContent = `${h}:${m}:${s}`;
    }
    tick(); setInterval(tick,1000);
  }

  // start
  document.addEventListener("DOMContentLoaded", init);
})();
