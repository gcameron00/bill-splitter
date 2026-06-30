/*
 * Split the Bill — front-end logic
 *
 * A small, dependency-free wizard that:
 *   1. asks how many people / groups are sharing the bill,
 *   2. collects the bill total,
 *   3. helps work out a tip,
 *   4. records how much each person actually paid, and
 *   5. works out the smallest set of repayments that settles everyone up.
 *
 * Nothing is sent anywhere — all state lives in this object in memory.
 */
(function () {
  "use strict";

  /** Number of wizard steps. */
  var TOTAL_STEPS = 5;

  /** Application state. */
  var state = {
    step: 1,
    peopleCount: 2,
    currency: "€",
    billTotal: 0,
    tip: 0,
    /** Array of { name: string, paid: number }. */
    payers: [],
  };

  /* ------------------------------------------------------------------ */
  /* Helpers                                                             */
  /* ------------------------------------------------------------------ */

  function $(selector, root) {
    return (root || document).querySelector(selector);
  }

  function $all(selector, root) {
    return Array.prototype.slice.call(
      (root || document).querySelectorAll(selector)
    );
  }

  /** Parse a user-entered number, returning 0 for anything invalid. */
  function num(value) {
    var n = parseFloat(value);
    return isFinite(n) && n > 0 ? n : 0;
  }

  /** Round to whole cents to avoid floating-point dust. */
  function round2(n) {
    return Math.round((n + Number.EPSILON) * 100) / 100;
  }

  /** Format a number as a currency string using the chosen symbol. */
  function money(amount) {
    var value = round2(amount).toFixed(2);
    // Symbols that read naturally as a suffix (e.g. "12.00 kr").
    if (state.currency === "kr" || state.currency === "CHF") {
      return value + " " + state.currency;
    }
    return state.currency + value;
  }

  /** A friendly default label for payer index i (0-based). */
  function defaultName(i) {
    return "Person " + (i + 1);
  }

  /* ------------------------------------------------------------------ */
  /* Settlement algorithm                                               */
  /* ------------------------------------------------------------------ */

  /**
   * Given the grand total and what each person paid, work out who owes who.
   *
   * Everyone's fair share is an equal slice of the grand total. A person's
   * balance is what they paid minus their share: positive means they are owed
   * money (a creditor), negative means they owe money (a debtor). We then
   * greedily match the biggest debtor to the biggest creditor until everyone
   * is square, which yields a near-minimal number of transfers.
   *
   * @param {number} grandTotal  bill + tip
   * @param {Array<{name:string, paid:number}>} payers
   * @returns {{share:number, balances:Array, transfers:Array}}
   */
  function settle(grandTotal, payers) {
    var n = payers.length;
    var share = n > 0 ? grandTotal / n : 0;

    var balances = payers.map(function (p) {
      return { name: p.name, paid: p.paid, balance: round2(p.paid - share) };
    });

    // Work on copies so we can mutate while matching.
    var debtors = balances
      .filter(function (b) {
        return b.balance < -0.005;
      })
      .map(function (b) {
        return { name: b.name, amount: -b.balance };
      });

    var creditors = balances
      .filter(function (b) {
        return b.balance > 0.005;
      })
      .map(function (b) {
        return { name: b.name, amount: b.balance };
      });

    // Largest amounts first for a tidy, minimal set of transfers.
    debtors.sort(function (a, b) {
      return b.amount - a.amount;
    });
    creditors.sort(function (a, b) {
      return b.amount - a.amount;
    });

    var transfers = [];
    var di = 0;
    var ci = 0;

    while (di < debtors.length && ci < creditors.length) {
      var debtor = debtors[di];
      var creditor = creditors[ci];
      var amount = Math.min(debtor.amount, creditor.amount);

      if (amount > 0.005) {
        transfers.push({
          from: debtor.name,
          to: creditor.name,
          amount: round2(amount),
        });
      }

      debtor.amount = round2(debtor.amount - amount);
      creditor.amount = round2(creditor.amount - amount);

      if (debtor.amount <= 0.005) di++;
      if (creditor.amount <= 0.005) ci++;
    }

    return { share: share, balances: balances, transfers: transfers };
  }

  /* ------------------------------------------------------------------ */
  /* Rendering                                                          */
  /* ------------------------------------------------------------------ */

  function showStep(step) {
    state.step = step;

    $all("[data-step]").forEach(function (section) {
      var isActive = Number(section.getAttribute("data-step")) === step;
      section.hidden = !isActive;
    });

    $all("[data-step-dot]").forEach(function (dot) {
      var dotStep = Number(dot.getAttribute("data-step-dot"));
      dot.classList.toggle("is-active", dotStep === step);
      dot.classList.toggle("is-done", dotStep < step);
    });

    // Move focus to the heading of the active step for keyboard/screen-reader
    // users, and scroll back to the top of the form.
    var active = $('[data-step="' + step + '"] .step__title');
    if (active) {
      active.setAttribute("tabindex", "-1");
      active.focus({ preventScroll: true });
    }
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  /** Build the per-payer rows on step 4. */
  function renderPayers() {
    var container = $("[data-payers]");
    container.innerHTML = "";

    for (var i = 0; i < state.peopleCount; i++) {
      var existing = state.payers[i] || { name: "", paid: 0 };

      var row = document.createElement("div");
      row.className = "payer";

      var nameField = document.createElement("div");
      nameField.className = "payer__name";
      var nameInput = document.createElement("input");
      nameInput.type = "text";
      nameInput.placeholder = defaultName(i);
      nameInput.value = existing.name;
      nameInput.setAttribute("data-payer-name", String(i));
      nameInput.setAttribute("aria-label", "Name for person " + (i + 1));
      nameField.appendChild(nameInput);

      var moneyField = document.createElement("div");
      moneyField.className = "money-input payer__paid";
      var symbol = document.createElement("span");
      symbol.className = "money-input__symbol";
      symbol.textContent = state.currency;
      var paidInput = document.createElement("input");
      paidInput.type = "number";
      paidInput.min = "0";
      paidInput.step = "0.01";
      paidInput.inputMode = "decimal";
      paidInput.placeholder = "0.00";
      paidInput.value = existing.paid ? String(existing.paid) : "";
      paidInput.setAttribute("data-payer-paid", String(i));
      paidInput.setAttribute("aria-label", "Amount paid by person " + (i + 1));
      moneyField.appendChild(symbol);
      moneyField.appendChild(paidInput);

      row.appendChild(nameField);
      row.appendChild(moneyField);
      container.appendChild(row);
    }

    updatePaidSummary();
  }

  /** Read the payer inputs into state. */
  function readPayers() {
    state.payers = [];
    for (var i = 0; i < state.peopleCount; i++) {
      var nameInput = $('[data-payer-name="' + i + '"]');
      var paidInput = $('[data-payer-paid="' + i + '"]');
      var name = nameInput && nameInput.value.trim();
      state.payers.push({
        name: name || defaultName(i),
        paid: round2(num(paidInput && paidInput.value)),
      });
    }
  }

  function grandTotal() {
    return round2(state.billTotal + state.tip);
  }

  /** Live "paid so far vs. total due" line on step 4. */
  function updatePaidSummary() {
    readPayers();
    var paid = state.payers.reduce(function (sum, p) {
      return sum + p.paid;
    }, 0);
    var due = grandTotal();
    var diff = round2(paid - due);

    var el = $("[data-paid-summary]");
    var msg = "Paid so far: " + money(paid) + " of " + money(due) + " due.";

    el.classList.remove("is-ok", "is-warn");
    if (Math.abs(diff) < 0.005) {
      el.classList.add("is-ok");
      msg += " That's the full amount. 🎉";
    } else if (diff < 0) {
      el.classList.add("is-warn");
      msg += " Still " + money(-diff) + " short.";
    } else {
      el.classList.add("is-warn");
      msg += " That's " + money(diff) + " over.";
    }
    el.textContent = msg;
  }

  /** Render the final settlement on step 5. */
  function renderResult() {
    readPayers();
    var due = grandTotal();
    var result = settle(due, state.payers);

    // Headline summary tiles.
    var summary = $("[data-summary]");
    summary.innerHTML = "";
    [
      { label: "Bill", value: money(state.billTotal) },
      { label: "Tip", value: money(state.tip) },
      { label: "Total", value: money(due) },
      { label: "Each share", value: money(result.share) },
    ].forEach(function (tile) {
      var div = document.createElement("div");
      div.className = "summary__tile";
      div.innerHTML =
        '<span class="summary__label"></span><span class="summary__value"></span>';
      $(".summary__label", div).textContent = tile.label;
      $(".summary__value", div).textContent = tile.value;
      summary.appendChild(div);
    });

    // Lead line + transfers.
    var lead = $("[data-result-lead]");
    var list = $("[data-settlements]");
    list.innerHTML = "";

    if (result.transfers.length === 0) {
      lead.textContent = "Everyone paid their fair share — all square!";
    } else {
      var word = result.transfers.length === 1 ? "payment" : "payments";
      lead.textContent =
        "Settle up with these " +
        result.transfers.length +
        " " +
        word +
        ":";

      result.transfers.forEach(function (t) {
        var li = document.createElement("li");
        li.className = "settlement";
        li.innerHTML =
          '<span class="settlement__from"></span>' +
          '<span class="settlement__arrow" aria-hidden="true">→</span>' +
          '<span class="settlement__to"></span>' +
          '<span class="settlement__amount"></span>';
        $(".settlement__from", li).textContent = t.from;
        $(".settlement__to", li).textContent = t.to;
        $(".settlement__amount", li).textContent = money(t.amount);
        list.appendChild(li);
      });
    }

    // Per-person breakdown.
    var balances = $("[data-balances]");
    balances.innerHTML = "";
    result.balances.forEach(function (b) {
      var row = document.createElement("div");
      row.className = "balance";
      var status;
      if (b.balance > 0.005) {
        status = "is owed " + money(b.balance);
        row.classList.add("is-credit");
      } else if (b.balance < -0.005) {
        status = "owes " + money(-b.balance);
        row.classList.add("is-debit");
      } else {
        status = "all square";
      }
      row.innerHTML =
        '<span class="balance__name"></span>' +
        '<span class="balance__paid"></span>' +
        '<span class="balance__status"></span>';
      $(".balance__name", row).textContent = b.name;
      $(".balance__paid", row).textContent = "paid " + money(b.paid);
      $(".balance__status", row).textContent = status;
      balances.appendChild(row);
    });
  }

  /* ------------------------------------------------------------------ */
  /* Validation per step                                                */
  /* ------------------------------------------------------------------ */

  function validateStep(step) {
    if (step === 1) {
      var count = parseInt($("#people-count").value, 10);
      if (!isFinite(count) || count < 2) {
        flash($("#people-count"), "Add at least 2 people or groups.");
        return false;
      }
      state.peopleCount = Math.min(count, 50);
      return true;
    }

    if (step === 2) {
      var total = num($("#bill-total").value);
      if (total <= 0) {
        flash($("#bill-total"), "Enter the bill total.");
        return false;
      }
      state.billTotal = round2(total);
      return true;
    }

    if (step === 3) {
      state.tip = round2(num($("#tip-amount").value));
      return true; // tip is optional
    }

    if (step === 4) {
      readPayers();
      var paid = state.payers.reduce(function (sum, p) {
        return sum + p.paid;
      }, 0);
      if (round2(paid) <= 0) {
        flash(
          $("[data-payer-paid='0']"),
          "Enter what at least one person paid."
        );
        return false;
      }
      return true;
    }

    return true;
  }

  /** Briefly highlight a field that failed validation. */
  function flash(el, message) {
    if (!el) return;
    el.classList.add("is-invalid");
    el.focus();
    var summary = $("[data-paid-summary]");
    if (message && el.closest('[data-step="4"]') && summary) {
      summary.textContent = message;
      summary.classList.add("is-warn");
    }
    setTimeout(function () {
      el.classList.remove("is-invalid");
    }, 1500);
  }

  /* ------------------------------------------------------------------ */
  /* Navigation                                                         */
  /* ------------------------------------------------------------------ */

  function next() {
    if (!validateStep(state.step)) return;

    var target = Math.min(state.step + 1, TOTAL_STEPS);

    if (target === 4) renderPayers();
    if (target === 5) renderResult();

    showStep(target);
  }

  function prev() {
    showStep(Math.max(state.step - 1, 1));
  }

  function restart() {
    state.step = 1;
    state.billTotal = 0;
    state.tip = 0;
    state.payers = [];

    $("#bill-total").value = "";
    $("#tip-amount").value = "";
    $("#people-count").value = String(state.peopleCount);
    $all(".chip").forEach(function (c) {
      c.classList.remove("is-selected");
    });
    updateTipSummary();

    showStep(1);
  }

  /* ------------------------------------------------------------------ */
  /* Tip handling                                                       */
  /* ------------------------------------------------------------------ */

  function currentBillForTip() {
    return round2(num($("#bill-total").value));
  }

  function updateTipSummary() {
    var summary = $("[data-tip-summary]");
    var tip = num($("#tip-amount").value);
    var bill = currentBillForTip();

    if (tip > 0 && bill > 0) {
      var pct = Math.round((tip / bill) * 100);
      summary.textContent =
        money(tip) + " tip — about " + pct + "% of the bill.";
    } else {
      summary.textContent =
        "Pick a suggestion or type the exact tip you left.";
    }

    // Highlight a chip if the typed tip matches its percentage.
    $all(".chip").forEach(function (chip) {
      var pct = Number(chip.getAttribute("data-tip-percent"));
      var expected = round2((bill * pct) / 100);
      var matches =
        bill > 0 &&
        Math.abs(round2(tip) - expected) < 0.005 &&
        (pct > 0 || round2(tip) === 0);
      chip.classList.toggle("is-selected", matches);
    });
  }

  function applyTipPercent(pct) {
    var bill = currentBillForTip();
    var tip = round2((bill * pct) / 100);
    $("#tip-amount").value = pct === 0 ? "0" : tip.toFixed(2);
    updateTipSummary();
  }

  /* ------------------------------------------------------------------ */
  /* Currency                                                           */
  /* ------------------------------------------------------------------ */

  function setCurrency(symbol) {
    state.currency = symbol;
    $all("[data-currency-symbol]").forEach(function (el) {
      el.textContent = symbol;
    });
  }

  /* ------------------------------------------------------------------ */
  /* Wiring                                                             */
  /* ------------------------------------------------------------------ */

  function init() {
    // Step navigation buttons.
    $all("[data-next]").forEach(function (btn) {
      btn.addEventListener("click", next);
    });
    $all("[data-prev]").forEach(function (btn) {
      btn.addEventListener("click", prev);
    });
    var restartBtn = $("[data-restart]");
    if (restartBtn) restartBtn.addEventListener("click", restart);

    // Prevent implicit form submission (Enter key) from reloading the page;
    // treat Enter as "continue" instead.
    var form = $("#bill-form");
    form.addEventListener("submit", function (e) {
      e.preventDefault();
      next();
    });

    // People count stepper.
    var countInput = $("#people-count");
    $("[data-count-decrement]").addEventListener("click", function () {
      countInput.value = String(Math.max(2, (parseInt(countInput.value, 10) || 2) - 1));
    });
    $("[data-count-increment]").addEventListener("click", function () {
      countInput.value = String(Math.min(50, (parseInt(countInput.value, 10) || 2) + 1));
    });

    // Currency selector.
    var currency = $("#currency");
    setCurrency(currency.value);
    currency.addEventListener("change", function () {
      setCurrency(currency.value);
      updateTipSummary();
    });

    // Tip chips + manual entry.
    $all(".chip").forEach(function (chip) {
      chip.addEventListener("click", function () {
        applyTipPercent(Number(chip.getAttribute("data-tip-percent")));
      });
    });
    $("#tip-amount").addEventListener("input", updateTipSummary);

    // Live paid summary on step 4 (event delegation).
    $("[data-payers]").addEventListener("input", updatePaidSummary);

    // Start on step 1.
    showStep(1);
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();
