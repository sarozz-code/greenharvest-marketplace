/* ==========================================================================
   GreenHarvest Organic Marketplace — Main Interactive Script
   Covers: Mobile Navigation, Persistent Basket, Product & Region Filters,
           and Accessible Form Validation.
   ========================================================================== */

document.addEventListener("DOMContentLoaded", () => {
  initMobileNav();
  initBasket();
  initMarketplaceFilters();
  initGrowerFilters();
  initContactForm();
});

/* Helper: Prevent HTML injection in dynamic basket markup */
function escapeHtml(text) {
  const div = document.createElement("div");
  div.textContent = String(text);
  return div.innerHTML;
}

/* --------------------------------------------------------------------------
   1. Accessible Mobile Navigation Toggle
   -------------------------------------------------------------------------- */
function initMobileNav() {
  const navToggle = document.getElementById("nav-toggle");
  const primaryNav = document.getElementById("primary-nav");

  if (!navToggle || !primaryNav) return;

  navToggle.addEventListener("click", () => {
    const isExpanded = navToggle.getAttribute("aria-expanded") === "true";
    navToggle.setAttribute("aria-expanded", String(!isExpanded));
    primaryNav.classList.toggle("is-open");
  });

  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape" && primaryNav.classList.contains("is-open")) {
      primaryNav.classList.remove("is-open");
      navToggle.setAttribute("aria-expanded", "false");
      navToggle.focus();
    }
  });
}

/* --------------------------------------------------------------------------
   2. Persistent Shopping Basket (localStorage across all 4 pages)
   -------------------------------------------------------------------------- */
function initBasket() {
  const STORAGE_KEY = "greenharvest_basket";
  const openBtn = document.getElementById("open-basket");
  const closeBtn = document.getElementById("close-basket");
  const drawer = document.getElementById("basket-drawer");
  const itemsContainer = document.getElementById("basket-items");
  const countBadge = document.getElementById("basket-count");
  const totalDisplay = document.getElementById("basket-total");
  const checkoutBtn = document.getElementById("checkout-btn");

  if (!drawer || !itemsContainer || !countBadge || !totalDisplay) return;

  let basket = loadBasket();

  function loadBasket() {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  }

  function saveBasket() {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(basket));
  }

  function openDrawer() {
    drawer.classList.add("is-open");
    drawer.setAttribute("aria-hidden", "false");
  }

  function closeDrawer() {
    drawer.classList.remove("is-open");
    drawer.setAttribute("aria-hidden", "true");
  }

  function renderBasket() {
    const totalItems = basket.reduce((sum, item) => sum + item.qty, 0);
    const totalPrice = basket.reduce((sum, item) => sum + item.price * item.qty, 0);

    countBadge.textContent = String(totalItems);
    totalDisplay.textContent = `$${totalPrice.toFixed(2)}`;

    if (basket.length === 0) {
      itemsContainer.innerHTML = "<p>Your organic basket is currently empty.</p>";
      return;
    }

    const itemsMarkup = basket
      .map(
        (item) => `
        <div class="basket-item">
          <div>
            <strong>${escapeHtml(item.name)}</strong>
            <p style="font-size: 0.9rem; color: #4b5563;">$${item.price.toFixed(2)} &times; ${item.qty}</p>
          </div>
          <div class="basket-controls">
            <button type="button" class="qty-btn" data-action="decrease" data-id="${escapeHtml(item.id)}" aria-label="Decrease quantity of ${escapeHtml(item.name)}">&minus;</button>
            <span>${item.qty}</span>
            <button type="button" class="qty-btn" data-action="increase" data-id="${escapeHtml(item.id)}" aria-label="Increase quantity of ${escapeHtml(item.name)}">+</button>
            <button type="button" class="remove-btn" data-action="remove" data-id="${escapeHtml(item.id)}" aria-label="Remove ${escapeHtml(item.name)} from basket">Remove</button>
          </div>
        </div>
      `
      )
      .join("");

    itemsContainer.innerHTML = `
      ${itemsMarkup}
      <div style="margin-top: 1rem; text-align: right;">
        <button type="button" class="remove-btn" data-action="clear-all">Clear Entire Basket</button>
      </div>
    `;
  }

  function addItem(id, name, price) {
    const existing = basket.find((item) => item.id === id);
    if (existing) {
      existing.qty += 1;
    } else {
      basket.push({ id, name, price: parseFloat(price), qty: 1 });
    }
    saveBasket();
    renderBasket();
    openDrawer();
  }

  if (openBtn) openBtn.addEventListener("click", openDrawer);
  if (closeBtn) closeBtn.addEventListener("click", closeDrawer);

  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape" && drawer.classList.contains("is-open")) {
      closeDrawer();
    }
  });

  document.querySelectorAll(".add-to-basket").forEach((button) => {
    button.addEventListener("click", () => {
      const { id, name, price } = button.dataset;
      if (id && name && price) {
        addItem(id, name, price);
      }
    });
  });

  itemsContainer.addEventListener("click", (event) => {
    const btn = event.target.closest("[data-action]");
    if (!btn) return;

    const { action, id } = btn.dataset;

    if (action === "clear-all") {
      basket = [];
      saveBasket();
      renderBasket();
      return;
    }

    const itemIndex = basket.findIndex((item) => item.id === id);
    if (itemIndex === -1) return;

    if (action === "increase") {
      basket[itemIndex].qty += 1;
    } else if (action === "decrease") {
      basket[itemIndex].qty -= 1;
      if (basket[itemIndex].qty <= 0) {
        basket.splice(itemIndex, 1);
      }
    } else if (action === "remove") {
      basket.splice(itemIndex, 1);
    }

    saveBasket();
    renderBasket();
  });

  if (checkoutBtn) {
    checkoutBtn.addEventListener("click", () => {
      if (basket.length === 0) {
        itemsContainer.innerHTML = "<p>Please add at least one organic item before checking out.</p>";
        return;
      }
      const orderTotal = totalDisplay.textContent;
      basket = [];
      saveBasket();
      renderBasket();
      itemsContainer.innerHTML = `
        <div class="form-feedback is-success">
          Thank you! Your mock order (${orderTotal}) has been placed for next-day farm crate delivery.
        </div>
      `;
    });
  }

  renderBasket();
}

/* --------------------------------------------------------------------------
   3. Marketplace Category & Keyword Search Filtering (products.html)
   -------------------------------------------------------------------------- */
function initMarketplaceFilters() {
  const filterButtons = document.querySelectorAll(".filter-btn");
  const searchInput = document.getElementById("product-search");
  const productCards = document.querySelectorAll(".product-card");
  const resultsStatus = document.getElementById("results-count");

  if (productCards.length === 0) return;

  let activeCategory = "all";
  let searchQuery = "";

  const urlParams = new URLSearchParams(window.location.search);
  const initialCategory = urlParams.get("category");
  if (initialCategory) {
    activeCategory = initialCategory;
    filterButtons.forEach((btn) => {
      const matches = btn.dataset.category === initialCategory;
      btn.classList.toggle("is-active", matches);
      btn.classList.toggle("btn-primary", matches);
      btn.classList.toggle("btn-outline", !matches);
    });
  }

  const initialQuery = urlParams.get("q");
  if (initialQuery && searchInput) {
    searchQuery = initialQuery.trim().toLowerCase();
    searchInput.value = initialQuery;
  }

  function applyFilters() {
    let visibleCount = 0;

    productCards.forEach((card) => {
      const cardCategory = card.dataset.category || "";
      const cardText = card.textContent.toLowerCase();

      const matchesCategory = activeCategory === "all" || cardCategory === activeCategory;
      const matchesSearch = cardText.includes(searchQuery);

      if (matchesCategory && matchesSearch) {
        card.classList.remove("is-hidden");
        visibleCount += 1;
      } else {
        card.classList.add("is-hidden");
      }
    });

    if (resultsStatus) {
      resultsStatus.textContent =
        visibleCount === 1
          ? "Showing 1 organic product"
          : `Showing ${visibleCount} organic products`;
    }
  }

  filterButtons.forEach((button) => {
    button.addEventListener("click", () => {
      activeCategory = button.dataset.category || "all";

      filterButtons.forEach((btn) => {
        const isSelected = btn === button;
        btn.classList.toggle("is-active", isSelected);
        btn.classList.toggle("btn-primary", isSelected);
        btn.classList.toggle("btn-outline", !isSelected);
      });

      applyFilters();
    });
  });

  if (searchInput) {
    searchInput.addEventListener("input", (event) => {
      searchQuery = event.target.value.trim().toLowerCase();
      applyFilters();
    });
  }

  applyFilters();
}

/* --------------------------------------------------------------------------
   4. Partner Growers Region Filter (farmers.html)
   -------------------------------------------------------------------------- */
function initGrowerFilters() {
  const regionButtons = document.querySelectorAll(".region-btn");
  const farmCards = document.querySelectorAll(".farm-card");

  if (regionButtons.length === 0 || farmCards.length === 0) return;

  regionButtons.forEach((button) => {
    button.addEventListener("click", () => {
      const selectedRegion = button.dataset.region || "all";

      regionButtons.forEach((btn) => {
        const isSelected = btn === button;
        btn.classList.toggle("is-active", isSelected);
        btn.classList.toggle("btn-primary", isSelected);
        btn.classList.toggle("btn-outline", !isSelected);
      });

      farmCards.forEach((card) => {
        const cardRegion = card.dataset.region || "";
        const shouldShow = selectedRegion === "all" || cardRegion === selectedRegion;
        card.classList.toggle("is-hidden", !shouldShow);
      });
    });
  });
}

/* --------------------------------------------------------------------------
   5. Accessible Contact & Vendor Form Validation (contact.html)
   -------------------------------------------------------------------------- */
function initContactForm() {
  const form = document.getElementById("contact-form");
  if (!form) return;

  const nameInput = document.getElementById("full-name");
  const emailInput = document.getElementById("email");
  const messageInput = document.getElementById("message");

  const nameError = document.getElementById("name-error");
  const emailError = document.getElementById("email-error");
  const messageError = document.getElementById("message-error");
  const feedback = document.getElementById("form-feedback");

  const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

  form.addEventListener("submit", (event) => {
    event.preventDefault();

    let isValid = true;
    nameError.textContent = "";
    emailError.textContent = "";
    messageError.textContent = "";
    feedback.textContent = "";
    feedback.className = "form-feedback";

    const nameVal = nameInput.value.trim();
    const emailVal = emailInput.value.trim();
    const messageVal = messageInput.value.trim();

    if (nameVal.length < 2) {
      nameError.textContent = "Please enter your full name (at least 2 characters).";
      isValid = false;
    }

    if (!emailPattern.test(emailVal)) {
      emailError.textContent = "Please enter a valid email address (e.g., name@domain.com).";
      isValid = false;
    }

    if (messageVal.length < 15) {
      messageError.textContent = "Please enter a message of at least 15 characters.";
      isValid = false;
    }

    if (!isValid) {
      return;
    }

    feedback.textContent = `Thank you, ${nameVal}! Your inquiry has been received and our team will respond within 1 business day.`;
    feedback.classList.add("is-success");
    form.reset();
  });
}

/* ==========================================================================
   Farm Tour Video & Transcript Controls
   ========================================================================== */
document.addEventListener("DOMContentLoaded", () => {
  const watchBtn = document.getElementById("watch-tour-btn");
  const tourVideo = document.getElementById("farm-tour-video");
  const transcriptBtn = document.getElementById("toggle-transcript");
  const transcriptBox = document.getElementById("video-transcript");

  if (watchBtn && tourVideo) {
    watchBtn.addEventListener("click", () => {
      if (tourVideo.paused) {
        tourVideo.play();
        watchBtn.textContent = "Pause Tour";
      } else {
        tourVideo.pause();
        watchBtn.textContent = "Watch Tour";
      }
    });

    tourVideo.addEventListener("ended", () => {
      watchBtn.textContent = "Watch Tour";
    });
  }

  if (transcriptBtn && transcriptBox) {
    transcriptBtn.addEventListener("click", () => {
      const isHidden = transcriptBox.hasAttribute("hidden");
      if (isHidden) {
        transcriptBox.removeAttribute("hidden");
        transcriptBtn.setAttribute("aria-expanded", "true");
        transcriptBtn.textContent = "Hide Transcript";
      } else {
        transcriptBox.setAttribute("hidden", "");
        transcriptBtn.setAttribute("aria-expanded", "false");
        transcriptBtn.textContent = "Read Transcript";
      }
    });
  }
});