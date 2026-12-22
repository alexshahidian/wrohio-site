(function () {
  var header = document.querySelector("[data-header]");
  var toggle = document.querySelector("[data-nav-toggle]");
  var nav = document.querySelector("[data-nav]");
  var inertTargets = document.querySelectorAll("main, .site-footer");

  function onScroll() {
    if (!header) return;
    header.classList.toggle("is-scrolled", window.scrollY > 8);
  }
  onScroll();
  window.addEventListener("scroll", onScroll, { passive: true });

  function setOpen(open) {
    if (!toggle || !nav) return;
    toggle.setAttribute("aria-expanded", open ? "true" : "false");
    nav.classList.toggle("is-open", open);
    document.body.classList.toggle("nav-open", open);
    inertTargets.forEach(function (el) {
      if (open) el.setAttribute("inert", "");
      else el.removeAttribute("inert");
    });
    if (open) {
      var first = nav.querySelector("a");
      if (first) first.focus();
    }
  }

  if (toggle && nav) {
    toggle.addEventListener("click", function () {
      setOpen(toggle.getAttribute("aria-expanded") !== "true");
    });
    nav.querySelectorAll("a").forEach(function (link) {
      link.addEventListener("click", function () {
        setOpen(false);
      });
    });
    document.addEventListener("keydown", function (event) {
      if (event.key === "Escape" && toggle.getAttribute("aria-expanded") === "true") {
        setOpen(false);
        toggle.focus();
      }
    });
    window.addEventListener("resize", function () {
      if (window.innerWidth > 1100) setOpen(false);
    });
  }

  var topic = new URLSearchParams(window.location.search).get("topic");
  if (topic) {
    document.querySelectorAll("[data-topic]").forEach(function (select) {
      Array.prototype.forEach.call(select.options, function (option) {
        if (option.value.toLowerCase() === topic.toLowerCase()) select.value = option.value;
      });
    });
  }

  function money(amount) {
    var whole = Math.abs(amount - Math.round(amount)) < 0.001;
    return new Intl.NumberFormat("en-US", {
      style: "currency",
      currency: "USD",
      minimumFractionDigits: whole ? 0 : 2,
      maximumFractionDigits: 2
    }).format(amount);
  }

  function moneyPlain(amount) {
    if (!Number.isFinite(amount)) amount = 0;
    var sign = amount < 0 ? "-" : "";
    var abs = Math.abs(amount);
    var whole = Math.abs(abs - Math.round(abs)) < 0.001;
    var body = whole ? String(Math.round(abs)) : abs.toFixed(2);
    return sign + "$" + body;
  }

  function formatPlainNumber(value) {
    if (!Number.isFinite(value)) return "";
    var rounded = Math.round(value * 100) / 100;
    if (Math.abs(rounded - Math.round(rounded)) < 0.001) return String(Math.round(rounded));
    return rounded.toFixed(2);
  }

  function parseNumber(raw) {
    var cleaned = String(raw == null ? "" : raw).replace(/[$,%\s]/g, "");
    if (!cleaned) return null;
    var value = Number(cleaned);
    if (!Number.isFinite(value)) return null;
    return value;
  }

  document.querySelectorAll("form[data-contact]").forEach(function (form) {
    form.addEventListener("submit", function (event) {
      event.preventDefault();
      if (!form.reportValidity()) return;

      var status = form.querySelector("[data-form-status]");
      var button = form.querySelector("[type='submit']");
      var original = button ? button.innerHTML : "";
      var payload = {};
      new FormData(form).forEach(function (value, key) {
        payload[key] = String(value).trim();
      });

      if (form.getAttribute("data-contact") === "valuation") {
        var bits = [
          "Home valuation request",
          payload.address ? "Address: " + payload.address : "",
          payload.beds ? "Beds: " + payload.beds : "",
          payload.baths ? "Baths: " + payload.baths : "",
          payload.notes ? "Notes: " + payload.notes : ""
        ].filter(Boolean);
        payload.inquiryType = "Home Valuation";
        payload.message = bits.join("\n");
      }

      if (!payload.message && payload.note) payload.message = payload.note;
      if (!payload.message && payload.inquiryType === "Joining WR") {
        payload.message = "I would like to talk about joining Western Reserve.";
      }
      if (!payload.inquiryType && payload.topic) payload.inquiryType = payload.topic;

      if (status) {
        status.hidden = false;
        status.classList.remove("form-error");
        status.textContent = "Sending…";
      }
      if (button) {
        button.disabled = true;
        button.textContent = "Sending…";
      }

      fetch("/api/contact", {
        method: "POST",
        headers: { "Content-Type": "application/json", Accept: "application/json" },
        body: JSON.stringify(payload)
      })
        .then(function (response) {
          return response.json().catch(function () {
            return { ok: false, error: "The form could not send just now." };
          }).then(function (data) {
            return { ok: response.ok && data && data.ok, data: data };
          });
        })
        .then(function (result) {
          if (result.ok) {
            form.reset();
            if (status) {
              status.hidden = false;
              status.classList.remove("form-error");
              status.textContent = "Thank you. We received your note and will reply soon.";
            }
            return;
          }
          var message = (result.data && result.data.error) || "The form could not send just now. Please call (216) 767-6078 or email info@wrohio.com.";
          if (status) {
            status.hidden = false;
            status.classList.add("form-error");
            status.textContent = message;
          }
        })
        .catch(function () {
          if (status) {
            status.hidden = false;
            status.classList.add("form-error");
            status.textContent = "The form could not send just now. Please call (216) 767-6078 or email info@wrohio.com.";
          }
        })
        .finally(function () {
          if (button) {
            button.disabled = false;
            button.innerHTML = original;
          }
        });
    });
  });

  var mortgage = document.querySelector("[data-mortgage]");
  if (mortgage) {
    var downMode = "percent";
    mortgage.querySelectorAll("[data-down-mode]").forEach(function (button) {
      button.addEventListener("click", function () {
        downMode = button.getAttribute("data-down-mode");
        mortgage.querySelectorAll("[data-down-mode]").forEach(function (other) {
          other.setAttribute("aria-pressed", other === button ? "true" : "false");
        });
        renderMortgage();
      });
    });
    function renderMortgage() {
      var price = parseNumber(mortgage.price.value) || 0;
      var downRaw = parseNumber(mortgage.down.value) || 0;
      var rate = parseNumber(mortgage.rate.value) || 0;
      var years = parseNumber(mortgage.term.value) || 30;
      var tax = parseNumber(mortgage.tax.value) || 0;
      var insurance = parseNumber(mortgage.insurance.value) || 0;
      var hoa = parseNumber(mortgage.hoa.value) || 0;
      var down = downMode === "percent" ? price * (downRaw / 100) : downRaw;
      if (down > price) down = price;
      var principal = Math.max(price - down, 0);
      var monthlyRate = rate / 100 / 12;
      var n = years * 12;
      var pi = 0;
      if (principal > 0 && n > 0) {
        pi = monthlyRate === 0
          ? principal / n
          : principal * monthlyRate * Math.pow(1 + monthlyRate, n) / (Math.pow(1 + monthlyRate, n) - 1);
      }
      var taxM = tax / 12;
      var insM = insurance / 12;
      var total = pi + taxM + insM + hoa;
      mortgage.querySelector("[data-pi]").textContent = money(pi);
      mortgage.querySelector("[data-tax]").textContent = money(taxM);
      mortgage.querySelector("[data-ins]").textContent = money(insM);
      mortgage.querySelector("[data-hoa]").textContent = money(hoa);
      mortgage.querySelector("[data-piti]").textContent = money(total);
      mortgage.querySelector("[data-loan]").textContent = money(principal);
    }
    mortgage.addEventListener("input", renderMortgage);
    mortgage.addEventListener("submit", function (event) { event.preventDefault(); });
    renderMortgage();
  }

  var seller = document.querySelector("[data-seller]");
  if (seller) {
    function renderSeller() {
      var price = parseNumber(seller.price.value) || 0;
      var payoff = parseNumber(seller.payoff.value) || 0;
      var commission = parseNumber(seller.commission.value) || 0;
      var closing = parseNumber(seller.closing.value) || 0;
      var transfer = parseNumber(seller.transfer.value) || 0;
      var commissionAmt = price * (commission / 100);
      var net = price - payoff - commissionAmt - closing - transfer;
      seller.querySelector("[data-commission-amt]").textContent = money(commissionAmt);
      seller.querySelector("[data-net]").textContent = money(net);
    }
    seller.addEventListener("input", renderSeller);
    seller.addEventListener("submit", function (event) { event.preventDefault(); });
    renderSeller();
  }

  var join = document.querySelector("[data-join-calc]");
  if (join) {
    var volumeEl = join.querySelector("#volume");
    var dealsEl = join.querySelector("#deals");
    var avgPriceEl = join.querySelector("#avgPrice");

    function writeSyncedValue(input, value, active) {
      if (!input || input === active) return;
      if (value == null || !Number.isFinite(value)) return;
      input.value = formatPlainNumber(value);
    }

    function syncJoinFields(active) {
      var volume = parseNumber(volumeEl.value);
      var deals = parseNumber(dealsEl.value);
      var avgPrice = parseNumber(avgPriceEl.value);

      if (active === volumeEl) {
        if (volume != null && deals != null && deals > 0) {
          writeSyncedValue(avgPriceEl, volume / deals, active);
        }
        return;
      }

      if (active === avgPriceEl || active === dealsEl) {
        if (avgPrice != null && deals != null) {
          writeSyncedValue(volumeEl, avgPrice * deals, active);
          return;
        }
        if (active === dealsEl && avgPrice == null && volume != null && deals != null && deals > 0) {
          writeSyncedValue(avgPriceEl, volume / deals, active);
        }
      }
    }

    function renderJoin() {
      var volume = parseNumber(volumeEl.value) || 0;
      var deals = parseNumber(dealsEl.value) || 0;
      var rate = (parseNumber(join.querySelector("#rate").value) || 0) / 100;
      var split = (parseNumber(join.querySelector("#currentSplit").value) || 0) / 100;
      var cap = parseNumber(join.querySelector("#cap").value) || 0;
      var monthly = parseNumber(join.querySelector("#monthly").value) || 0;
      var perDeal = parseNumber(join.querySelector("#perDeal").value) || 0;
      var gci = volume * rate;
      var companyDollar = gci * (1 - split);
      if (cap > 0) companyDollar = Math.min(companyDollar, cap);
      var currentNet = gci - companyDollar - monthly * 12 - perDeal * deals;
      var wrNet = gci * 0.95 - 40 * deals;
      var savings = wrNet - currentNet;
      join.querySelector("[data-gci]").textContent = moneyPlain(gci);
      join.querySelector("[data-current-net]").textContent = moneyPlain(currentNet);
      join.querySelector("[data-wr-net]").textContent = moneyPlain(wrNet);
      join.querySelector("[data-savings]").textContent = moneyPlain(savings);
    }

    join.addEventListener("input", function (event) {
      var target = event.target;
      if (target === volumeEl || target === dealsEl || target === avgPriceEl) {
        syncJoinFields(target);
      }
      renderJoin();
    });
    join.addEventListener("submit", function (event) { event.preventDefault(); });
    renderJoin();
  }
})();
