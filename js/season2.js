import { collection, doc, runTransaction, updateDoc } from "https://www.gstatic.com/firebasejs/10.8.0/firebase-firestore.js";
import { auth } from "./firebase.js";
import { showToast } from "./app.js";
import { exportCSV, exportPDF, exportTableAsImage } from "./export.js";

const SEASON_ID = "KL2-2027";
const YEAR = 2027;
const MONTHLY_CONTRIBUTION = 1000;
const LOT_PAYOUT = 12000;
const UPI_ID = "9633962953@slc";
const DEFAULT_REPAYMENT_MESSAGE = "Hlo Kuri Paisa ayakk tto";
const MONTHS = [
  "January", "February", "March", "April", "May", "June",
  "July", "August", "September", "October", "November", "December"
];

const MEMBERS = [
  "Vazim 1", "Sinan PK 1", "Munna 3", "Safu 4", "Sinan PK 3", "Sinan PK 5",
  "Shibil PK 1", "Munna 1", "Safuwan Pootham 1", "Zinan 3", "Zinan 4", "Aslam 2",
  "Munna 2", "Manaf 1", "Shahzin", "Midlaj 3", "Safu 3", "Midlaj 2",
  "Manaf 2", "Safu 5", "Sinan PK 4", "Sinan PK 2", "Midlaj 1", "Aseeb 1",
  "Aslam 1", "Safu 1", "Sherbin", "Vazim 2", "Aseeb 3", "Aseeb 2",
  "Zinan 1", "Shibil PK 2", "Zinan 2", "Safwan Pootham 2", "Sajad", "Safu 2"
];

const PHONE_NUMBERS = Array(MEMBERS.length).fill("");

const INITIAL_BOOKINGS = {
  "January": ["KL2-008", "KL2-009", "KL2-013"],
  "February": ["KL2-003", "KL2-014", "KL2-019"],
  "March": ["KL2-010"],
  "April": ["KL2-016", "KL2-018", "KL2-023"]
};

function memberId(index) {
  return `KL2-${String(index + 1).padStart(3, "0")}`;
}

function bookingRequests(month) {
  const requests = INITIAL_BOOKINGS[month] || [];
  return [
    requests.slice(0, 1),
    requests.slice(1, 2),
    requests.slice(2, 3)
  ];
}

function slotId(monthIndex, lotNumber) {
  return `${YEAR}-${String(monthIndex + 1).padStart(2, "0")}-${lotNumber}`;
}

function emptyLedger(memberId) {
  return {
    memberId,
    seasonId: SEASON_ID,
    ...Object.fromEntries(MONTHS.map((month) => [month, 0]))
  };
}

function getBookingRefs(db) {
  return MONTHS.flatMap((_, monthIndex) => [1, 2, 3].map((lotNumber) =>
    doc(db, "season2Bookings", slotId(monthIndex, lotNumber))
  ));
}

export async function ensureSeason2Seeded(db) {
  const settingsRef = doc(db, "settings", "season2Settings");

  await runTransaction(db, async (transaction) => {
    const settingsSnap = await transaction.get(settingsRef);
    const settings = settingsSnap.exists() ? settingsSnap.data() : {};
    const settingsData = {
      seasonId: SEASON_ID,
      seasonName: "KL2 Kuri Season 2",
      year: YEAR,
      startsAt: "2027-01-15",
      endsAt: "2027-12-15",
      monthlyContribution: MONTHLY_CONTRIBUTION,
      annualContribution: 12000,
      memberCount: MEMBERS.length,
      lotsPerMonth: 3,
      prizePayout: LOT_PAYOUT,
      seeded: true,
      schemaVersion: 7
    };

    if (settingsSnap.exists() && settings.schemaVersion >= 7) {
      const bookingSnapshots = [];
      for (const bookingRef of getBookingRefs(db)) {
        bookingSnapshots.push(await transaction.get(bookingRef));
      }

      transaction.set(settingsRef, settingsData, { merge: true });
      bookingSnapshots.forEach((bookingSnap) => {
        if (bookingSnap.exists()) return;

        const [year, monthNumberText, lotNumberText] = bookingSnap.id.split("-");
        const monthIndex = Number(monthNumberText) - 1;
        const lotNumber = Number(lotNumberText);
        if (!MONTHS[monthIndex] || ![1, 2, 3].includes(lotNumber)) return;
        const requests = bookingRequests(MONTHS[monthIndex])[lotNumber - 1] || [];
        transaction.set(bookingSnap.ref, {
          seasonId: SEASON_ID,
          year: YEAR,
          month: MONTHS[monthIndex],
          monthNumber: monthIndex + 1,
          lotNumber,
          requestMemberIds: requests,
          winnerMemberId: null,
          drawnAt: null
        });
      });
      return;
    }

    if (settingsSnap.exists()) {
      const ledgerRefs = MEMBERS.map((_, index) => doc(db, "season2Ledgers", memberId(index)));
      const memberRefs = MEMBERS.map((_, index) => doc(db, "season2Members", memberId(index)));
      const ledgerSnapshots = [];
      for (const ledgerRef of ledgerRefs) {
        ledgerSnapshots.push(await transaction.get(ledgerRef));
      }
      const memberSnapshots = [];
      for (const memberRef of memberRefs) {
        memberSnapshots.push(await transaction.get(memberRef));
      }

      transaction.set(settingsRef, settingsData, { merge: true });
      for (let index = 0; index < 24; index += 1) {
        const oldId = `KL2-${String(index + 1).padStart(2, "0")}`;
        transaction.delete(doc(db, "season2Members", oldId));
        transaction.delete(doc(db, "season2Ledgers", oldId));
      }
      ledgerSnapshots.forEach((ledgerSnap, index) => {
        if (!ledgerSnap.exists()) {
          transaction.set(ledgerRefs[index], emptyLedger(memberId(index)));
        }
      });
      memberSnapshots.forEach((memberSnap, index) => {
        const serialNo = index + 1;
        const id = memberId(index);
        if (!memberSnap.exists()) {
          transaction.set(memberRefs[index], {
            id,
            seasonId: SEASON_ID,
            serialNo,
            name: MEMBERS[index],
            phone: PHONE_NUMBERS[index],
            joinDate: `${YEAR}-01-01`
          });
          return;
        }

        const member = memberSnap.data();
        const updates = { id, serialNo, name: MEMBERS[index], seasonId: SEASON_ID };
        if (!Object.prototype.hasOwnProperty.call(member, "phone")) updates.phone = PHONE_NUMBERS[index];
        if (!member.joinDate) updates.joinDate = `${YEAR}-01-01`;
        transaction.set(memberRefs[index], updates, { merge: true });
      });
      MONTHS.forEach((month, monthIndex) => {
        const requests = bookingRequests(month);
        [1, 2, 3].forEach((lotNumber) => {
          transaction.set(doc(db, "season2Bookings", slotId(monthIndex, lotNumber)), {
            seasonId: SEASON_ID,
            year: YEAR,
            month,
            monthNumber: monthIndex + 1,
            lotNumber,
            requestMemberIds: requests[lotNumber - 1],
            winnerMemberId: null,
            drawnAt: null
          }, { merge: true });
        });
      });
      return;
    }

    transaction.set(settingsRef, settingsData);

    MEMBERS.forEach((name, index) => {
      const serialNo = index + 1;
      const id = memberId(index);
      transaction.set(doc(db, "season2Members", id), {
        id,
        seasonId: SEASON_ID,
        serialNo,
        name,
        phone: PHONE_NUMBERS[index],
        joinDate: `${YEAR}-01-01`
      });
      transaction.set(doc(db, "season2Ledgers", id), emptyLedger(id));
    });

    MONTHS.forEach((month, monthIndex) => {
      const initialRequests = bookingRequests(month);
      [1, 2, 3].forEach((lotNumber) => {
        transaction.set(doc(db, "season2Bookings", slotId(monthIndex, lotNumber)), {
          seasonId: SEASON_ID,
          year: YEAR,
          month,
          monthNumber: monthIndex + 1,
          lotNumber,
          requestMemberIds: initialRequests[lotNumber - 1],
          winnerMemberId: null,
          drawnAt: null
        });
      });
    });
  });
}

async function addBooking(db, booking, memberId) {
  await runTransaction(db, async (transaction) => {
    const bookingRefs = getBookingRefs(db);
    const bookingSnapshots = [];
    for (const bookingRef of bookingRefs) {
      bookingSnapshots.push(await transaction.get(bookingRef));
    }
    const bookingSnap = bookingSnapshots.find((snapshot) => snapshot.id === booking.id);
    if (!bookingSnap.exists()) throw new Error("This booking slot is not available.");

    const latest = bookingSnap.data();
    const requests = latest.requestMemberIds || [];
    if (latest.winnerMemberId) throw new Error("This lot has already been drawn.");
    if (requests.includes(memberId)) throw new Error("This member has already booked this lot.");
    if (bookingSnapshots.some((snapshot) =>
      snapshot.id !== booking.id && snapshot.exists() && snapshot.data().winnerMemberId === memberId
    )) {
      throw new Error("This member has already received a lot this season.");
    }

    transaction.update(bookingSnap.ref, { requestMemberIds: [...requests, memberId] });
  });
}

function secureRandomIndex(length) {
  if (!Number.isInteger(length) || length < 1) {
    throw new Error("Cannot draw from an empty booking list.");
  }

  const range = 0x100000000;
  const limit = Math.floor(range / length) * length;
  const randomValue = new Uint32Array(1);
  do {
    crypto.getRandomValues(randomValue);
  } while (randomValue[0] >= limit);

  return randomValue[0] % length;
}

async function drawBooking(db, booking) {
  let winnerId;

  await runTransaction(db, async (transaction) => {
    const bookingRefs = getBookingRefs(db);
    const bookingSnapshots = [];
    for (const bookingRef of bookingRefs) {
      bookingSnapshots.push(await transaction.get(bookingRef));
    }
    const bookingSnap = bookingSnapshots.find((snapshot) => snapshot.id === booking.id);
    if (!bookingSnap.exists()) throw new Error("This booking slot is not available.");

    const latest = bookingSnap.data();
    const requests = latest.requestMemberIds || [];
    if (latest.winnerMemberId) throw new Error("This lot has already been drawn.");
    if (requests.length < 2) throw new Error("At least two members must book before drawing lots.");

    const priorWinners = new Set(bookingSnapshots
      .filter((snapshot) => snapshot.id !== booking.id && snapshot.exists())
      .map((snapshot) => snapshot.data().winnerMemberId)
      .filter(Boolean));
    const eligibleRequests = requests.filter((memberId) => !priorWinners.has(memberId));
    if (eligibleRequests.length === 0) throw new Error("No eligible booking requests remain.");

    winnerId = eligibleRequests[secureRandomIndex(eligibleRequests.length)];
    transaction.update(bookingSnap.ref, {
      winnerMemberId: winnerId,
      drawnAt: new Date().toISOString(),
      payoutAmount: LOT_PAYOUT
    });
  });

  return winnerId;
}

async function confirmSingleBooking(db, booking) {
  let winnerId;
  await runTransaction(db, async (transaction) => {
    const bookingSnapshots = [];
    for (const bookingRef of getBookingRefs(db)) {
      bookingSnapshots.push(await transaction.get(bookingRef));
    }
    const bookingSnap = bookingSnapshots.find((snapshot) => snapshot.id === booking.id);
    if (!bookingSnap || !bookingSnap.exists()) throw new Error("This booking slot is not available.");

    const requests = bookingSnap.data().requestMemberIds || [];
    if (bookingSnap.data().winnerMemberId) throw new Error("This lot has already been confirmed.");
    if (requests.length !== 1) throw new Error("A sole booking is required to confirm without a draw.");

    winnerId = requests[0];
    if (bookingSnapshots.some((snapshot) =>
      snapshot.id !== booking.id && snapshot.exists() && snapshot.data().winnerMemberId === winnerId
    )) {
      throw new Error("This member has already received a lot this season.");
    }

    transaction.update(bookingSnap.ref, {
      winnerMemberId: winnerId,
      drawnAt: new Date().toISOString(),
      payoutAmount: LOT_PAYOUT
    });
  });
  return winnerId;
}

export function initSeason2(db, members, bookings) {
  const memberList = sortMembersById(members);
  const bookingMap = new Map(bookings.map((booking) => [booking.id, booking]));
  const container = document.getElementById("season2-months");
  const roster = document.getElementById("season2-members");
  const summary = document.getElementById("season2-summary");
  const stats = document.getElementById("season2-stats");
  const monthFilter = document.getElementById("season2-month-filter");
  if (!container || !roster || !summary || !stats || !monthFilter) return;

  summary.textContent = "Season 2 begins 15 January 2027. Contribution: ₹1,000 per month (₹12,000 per member for the year). Three ₹12,000 lots are available each month; monthly draw date is the 15th.";

  const selectedMonth = monthFilter.value || "all";
  const bookingSlots = [...bookingMap.values()];
  const bookedSlots = bookingSlots.filter((booking) => (booking.requestMemberIds || []).length > 0).length;
  const pendingDraws = bookingSlots.filter((booking) =>
    !booking.winnerMemberId && (booking.requestMemberIds || []).length > 1
  ).length;
  renderSeason2Stats(stats, [
    { label: "Registered members", value: memberList.length, detail: "Season 2 roster" },
    { label: "Monthly contribution", value: "₹1,000", detail: "₹12,000 per member yearly" },
    { label: "Booked lots", value: `${bookedSlots} / 36`, detail: "Three lots each month" },
    { label: "Draws pending", value: pendingDraws, detail: "Lots with multiple requests" }
  ]);

  roster.replaceChildren();
  memberList.forEach((member) => {
    const item = document.createElement("li");
    item.textContent = `${member.id} — ${member.name}`;
    roster.appendChild(item);
  });

  monthFilter.value = selectedMonth;
  monthFilter.onchange = () => initSeason2(db, members, bookings);

  container.replaceChildren();
  if (memberList.length === 0 || bookingMap.size === 0) {
    const emptyState = document.createElement("p");
    emptyState.className = "season2-empty";
    emptyState.textContent = "Season 2 data is not available yet. Sign in as a manager to initialize it.";
    container.appendChild(emptyState);
    return;
  }

  const memberById = new Map(memberList.map((member) => [member.id, member]));
  const canManage = Boolean(auth.currentUser && !auth.currentUser.isAnonymous);

  MONTHS.forEach((month, monthIndex) => {
    if (selectedMonth !== "all" && selectedMonth !== month) return;

    const monthCard = document.createElement("section");
    monthCard.className = "season2-month-card";
    const heading = document.createElement("h3");
    heading.textContent = `${month} ${YEAR}`;
    monthCard.appendChild(heading);

    [1, 2, 3].forEach((lotNumber) => {
      const booking = bookingMap.get(slotId(monthIndex, lotNumber));
      if (!booking) return;

      const slot = document.createElement("div");
      slot.className = "season2-slot";
      const title = document.createElement("h4");
      title.textContent = `Lot ${lotNumber}`;
      slot.appendChild(title);

      const requests = booking.requestMemberIds || [];
      const winner = booking.winnerMemberId ? memberById.get(booking.winnerMemberId) : null;
      const status = document.createElement("p");
      status.className = "season2-slot-status";
      if (winner) {
        status.textContent = `Draw winner: ${winner.name} (${winner.id})`;
      } else if (requests.length > 1) {
        status.textContent = `${requests.length} bookings — draw pending`;
      } else if (requests.length === 1) {
        const member = memberById.get(requests[0]);
        status.textContent = member ? `1 booking — no draw needed: ${member.name}` : "1 booking — no draw needed";
      } else {
        status.textContent = "Available for booking";
      }
      slot.appendChild(status);

      if (requests.length > 0) {
        const requestList = document.createElement("ul");
        requestList.className = "season2-request-list";
        const requestedMembers = requests
          .map((memberId) => memberById.get(memberId))
          .filter(Boolean);
        const unknownRequests = requests.filter((memberId) => !memberById.has(memberId));
        sortMembersById(requestedMembers).forEach((member) => {
          const requestItem = document.createElement("li");
          requestItem.textContent = `${member.id} — ${member.name}`;
          if (member.id === booking.winnerMemberId) requestItem.classList.add("season2-winner");
          requestList.appendChild(requestItem);
        });
        unknownRequests.forEach((memberId) => {
          const requestItem = document.createElement("li");
          requestItem.textContent = memberId;
          if (memberId === booking.winnerMemberId) requestItem.classList.add("season2-winner");
          requestList.appendChild(requestItem);
        });
        slot.appendChild(requestList);
      }

      if (canManage && !winner) {
        const controls = document.createElement("div");
        controls.className = "season2-admin-controls";

        const select = document.createElement("select");
        select.className = "custom-select";
        select.setAttribute("aria-label", `Choose member for ${month} Lot ${lotNumber}`);
        const placeholder = document.createElement("option");
        placeholder.value = "";
        placeholder.textContent = "-- Select member --";
        select.appendChild(placeholder);

        memberList.forEach((member) => {
          const alreadyWon = bookings.some((entry) => entry.winnerMemberId === member.id);
          if (requests.includes(member.id) || alreadyWon) return;
          const option = document.createElement("option");
          option.value = member.id;
          option.textContent = `${member.id} — ${member.name}`;
          select.appendChild(option);
        });

        const bookButton = document.createElement("button");
        bookButton.type = "button";
        bookButton.className = "btn-secondary";
        bookButton.textContent = "Book lot";
        bookButton.disabled = memberList.every((member) =>
          requests.includes(member.id) || bookings.some((entry) => entry.winnerMemberId === member.id)
        );
        bookButton.addEventListener("click", async () => {
          if (!select.value) {
            showToast("Select a member to book this lot.", "error");
            return;
          }
          try {
            await addBooking(db, booking, select.value);
            showToast("Booking request added.", "success");
          } catch (error) {
            console.error("Season 2 booking failed:", error);
            showToast(`Booking failed: ${error.message}`, "error");
          }
        });
        controls.append(select, bookButton);

        if (requests.length > 1) {
          const drawButton = document.createElement("button");
          drawButton.type = "button";
          drawButton.className = "btn-primary";
          drawButton.textContent = "Draw winner";
          drawButton.addEventListener("click", async () => {
            try {
              const winnerId = await drawBooking(db, booking);
              const drawnWinner = memberById.get(winnerId);
              showToast(`Draw complete: ${drawnWinner ? drawnWinner.name : winnerId} selected.`, "success");
            } catch (error) {
              console.error("Season 2 lot draw failed:", error);
              showToast(`Draw failed: ${error.message}`, "error");
            }
          });
          controls.appendChild(drawButton);
        }

        slot.appendChild(controls);
      }

      monthCard.appendChild(slot);
    });

    container.appendChild(monthCard);
  });
}

function setupSeason2UpiPayment(members) {
  const memberSelect = document.getElementById("season2-upi-member");
  const monthSelect = document.getElementById("season2-upi-month");
  const amountInput = document.getElementById("season2-upi-amount");
  const payLink = document.getElementById("season2-upi-pay");
  const copyButton = document.getElementById("season2-copy-upi");
  if (!memberSelect || !monthSelect || !amountInput || !payLink || !copyButton) return;

  const currentMember = memberSelect.value;
  const currentMonth = monthSelect.value || "January";
  memberSelect.replaceChildren(new Option("Select your member", ""));
  members.forEach((member) => {
    const option = new Option(`${member.id} — ${member.name}`, member.id);
    memberSelect.appendChild(option);
  });
  memberSelect.value = currentMember;

  monthSelect.replaceChildren();
  MONTHS.forEach((month) => monthSelect.appendChild(new Option(month, month)));
  monthSelect.value = currentMonth;

  const updatePayLink = () => {
    const member = members.find((entry) => entry.id === memberSelect.value);
    const amount = Number(amountInput.value);
    const validAmount = Number.isSafeInteger(amount) && amount > 0;
    if (!member || !validAmount) {
      payLink.href = "#";
      payLink.classList.add("is-disabled");
      payLink.setAttribute("aria-disabled", "true");
      return;
    }

    const params = new URLSearchParams({
      pa: UPI_ID,
      pn: "KL2 Kuri",
      am: String(amount),
      cu: "INR",
      tn: `S2 ${member.id} ${monthSelect.value} 2027`
    });
    payLink.href = `upi://pay?${params.toString()}`;
    payLink.classList.remove("is-disabled");
    payLink.setAttribute("aria-disabled", "false");
  };

  memberSelect.onchange = updatePayLink;
  monthSelect.onchange = updatePayLink;
  amountInput.oninput = updatePayLink;
  payLink.onclick = (event) => {
    if (payLink.getAttribute("aria-disabled") === "true") {
      event.preventDefault();
      showToast("Select a member and valid amount before paying.", "error");
    }
  };
  copyButton.onclick = async () => {
    try {
      await navigator.clipboard.writeText(UPI_ID);
      showToast("UPI ID copied.", "success");
    } catch (error) {
      console.error("Could not copy UPI ID:", error);
      showToast("Could not copy UPI ID. Please copy it manually.", "error");
    }
  };
  updatePayLink();
}

function renderSeason2Stats(container, items) {
  container.replaceChildren();
  items.forEach((item) => {
    const card = document.createElement("article");
    card.className = "season2-stat-card";

    const label = document.createElement("span");
    label.className = "season2-stat-label";
    label.textContent = item.label;

    const value = document.createElement("strong");
    value.className = "season2-stat-value";
    value.textContent = item.value;

    const detail = document.createElement("span");
    detail.className = "season2-stat-detail";
    detail.textContent = item.detail;

    card.append(label, value, detail);
    container.appendChild(card);
  });
}

function formatCurrency(value) {
  return `₹${(Number(value) || 0).toLocaleString("en-IN")}`;
}

function getPaidAmount(ledger) {
  return MONTHS.reduce((total, month) => total + (Number(ledger && ledger[month]) || 0), 0);
}

function getCurrentSeasonMonth() {
  const now = new Date();
  if (now.getFullYear() < YEAR) return -1;
  if (now.getFullYear() > YEAR) return MONTHS.length - 1;
  return now.getMonth();
}

function getWhatsappNumber(phone) {
  const digits = String(phone || "").replace(/\D/g, "");
  if (digits.length === 10) return `91${digits}`;
  if (digits.length === 12 && digits.startsWith("91")) return digits;
  return "";
}

function appendCell(row, value, className = "") {
  const cell = document.createElement("td");
  cell.textContent = value == null ? "" : String(value);
  if (className) cell.className = className;
  row.appendChild(cell);
  return cell;
}

function populateMonthSelect(select) {
  if (!select) return;
  const selected = select.value;
  select.replaceChildren();
  MONTHS.forEach((month) => select.appendChild(new Option(month, month)));
  select.value = MONTHS.includes(selected) ? selected : "January";
}

function populateMemberSelect(select, members, placeholder) {
  if (!select) return;
  const selected = select.value;
  select.replaceChildren(new Option(placeholder, ""));
  sortMembersById(members).forEach((member) => {
    select.appendChild(new Option(`${member.id} — ${member.name}`, member.id));
  });
  if (members.some((member) => member.id === selected)) select.value = selected;
}

function sortMembersById(members) {
  return [...members].sort((a, b) => {
    const personA = getMemberPersonSortKey(a);
    const personB = getMemberPersonSortKey(b);
    const nameDifference = personA.base.localeCompare(personB.base, undefined, { sensitivity: "base" });
    if (nameDifference !== 0) return nameDifference;
    if (personA.slot !== personB.slot) return personA.slot - personB.slot;
    return String(a.id || "").localeCompare(String(b.id || ""), undefined, { numeric: true });
  });
}

function getMemberPersonSortKey(member) {
  const name = String(member?.name || "").trim();
  const match = name.match(/^(.*?)\s+(\d+)$/);
  if (!match) return { base: name || String(member?.id || ""), slot: 0 };
  return { base: match[1].trim(), slot: Number(match[2]) || 0 };
}

function sortPaymentsByMember(payments, memberById) {
  return [...payments].sort((a, b) => {
    const memberA = memberById.get(a.memberId);
    const memberB = memberById.get(b.memberId);
    if (memberA && memberB) {
      const personA = getMemberPersonSortKey(memberA);
      const personB = getMemberPersonSortKey(memberB);
      const nameDifference = personA.base.localeCompare(personB.base, undefined, { sensitivity: "base" });
      if (nameDifference !== 0) return nameDifference;
      if (personA.slot !== personB.slot) return personA.slot - personB.slot;
    } else if (memberA) {
      return -1;
    } else if (memberB) {
      return 1;
    }

    const idDifference = String(a.memberId || "").localeCompare(
      String(b.memberId || ""),
      undefined,
      { numeric: true }
    );
    if (idDifference !== 0) return idDifference;

    return String(b.paymentDate || "").localeCompare(String(a.paymentDate || ""));
  });
}

async function addSeason2Payment(db, member, month, amount, paymentDate, note) {
  if (!auth.currentUser || auth.currentUser.isAnonymous) {
    throw new Error("Sign in as a manager to record payments.");
  }
  if (!member || !MONTHS.includes(month)) throw new Error("Choose a valid member and month.");
  if (!Number.isSafeInteger(amount) || amount <= 0) throw new Error("Enter a whole amount greater than zero.");
  if (!paymentDate) throw new Error("Choose the payment date.");

  const paymentRef = doc(collection(db, "season2Payments"));
  const ledgerRef = doc(db, "season2Ledgers", member.id);

  await runTransaction(db, async (transaction) => {
    const ledgerSnap = await transaction.get(ledgerRef);
    const ledger = ledgerSnap.exists() ? ledgerSnap.data() : emptyLedger(member.id);
    const currentAmount = Number(ledger[month]) || 0;

    transaction.set(ledgerRef, {
      seasonId: SEASON_ID,
      memberId: member.id,
      [month]: currentAmount + amount
    }, { merge: true });

    transaction.set(paymentRef, {
      seasonId: SEASON_ID,
      memberId: member.id,
      memberName: member.name,
      month,
      amount,
      paymentDate,
      note: note.trim() || "Regular contribution",
      recordedAt: new Date().toISOString()
    });
  });
}

export function initSeason2Board(db, members, ledgers, bookings, payments = []) {
  const head = document.getElementById("season2-board-head");
  const body = document.getElementById("season2-board-body");
  const foot = document.getElementById("season2-board-foot");
  if (!head || !body || !foot) return;
  const payButton = document.getElementById("season2-board-pay-now");
  if (payButton) {
    payButton.hidden = true;
  }
  const ledgerMap = new Map(ledgers.map((ledger) => [ledger.memberId, ledger]));
  const ledgerMapForExport = (memberId) => ledgerMap.get(memberId) || emptyLedger(memberId);
  const mobileMonths = document.getElementById("season2-mobile-months");
  const mobileMonthSelect = document.getElementById("season2-mobile-month-select");

  const renderMobileMonths = (selectedMonth) => {
    if (!mobileMonths) return;
    mobileMonths.replaceChildren();
    const monthIndex = MONTHS.indexOf(selectedMonth);
    if (monthIndex < 0) return;
    const month = MONTHS[monthIndex];
      const monthBox = document.createElement("section");
      monthBox.className = "season2-mobile-month-box";
      if (monthIndex === getCurrentSeasonMonth()) monthBox.classList.add("current");
      const monthHeader = document.createElement("header");
      const monthTotal = members.reduce((sum, member) => {
        const ledger = ledgerMap.get(member.id) || emptyLedger(member.id);
        return sum + (Number(ledger[month]) || 0);
      }, 0);
      monthHeader.innerHTML = `<div><strong>${month}</strong><small>${members.length} members</small></div><b>${formatCurrency(monthTotal)}</b>`;
      monthBox.appendChild(monthHeader);

      const memberList = document.createElement("div");
      memberList.className = "season2-mobile-member-list";
      sortMembersById(members)
        .forEach((member) => {
          const ledger = ledgerMap.get(member.id) || emptyLedger(member.id);
          const paid = Number(ledger[month]) || 0;
          const memberBox = document.createElement("button");
          memberBox.type = "button";
          memberBox.className = "season2-mobile-member-box";
          memberBox.classList.add(paid >= MONTHLY_CONTRIBUTION ? "paid" : paid > 0 ? "partial" : monthIndex <= getCurrentSeasonMonth() ? "overdue" : "upcoming");
          memberBox.innerHTML = `<span><strong>${member.name}</strong><small>${member.id}</small></span><b>${paid ? formatCurrency(paid) : "—"}</b>`;
          memberBox.addEventListener("click", () => openSeason2PaymentDialog(db, member, month, paid, payments));
          memberList.appendChild(memberBox);
        });
      monthBox.appendChild(memberList);
      mobileMonths.appendChild(monthBox);
  };

  if (mobileMonthSelect) {
    mobileMonthSelect.replaceChildren();
    MONTHS.forEach((month) => mobileMonthSelect.appendChild(new Option(month, month)));
    const currentIndex = getCurrentSeasonMonth();
    const defaultMonth = MONTHS[currentIndex >= 0 ? currentIndex : 0];
    mobileMonthSelect.value = defaultMonth;
    renderMobileMonths(defaultMonth);
    mobileMonthSelect.onchange = () => renderMobileMonths(mobileMonthSelect.value);
  } else {
    const currentIndex = getCurrentSeasonMonth();
    renderMobileMonths(MONTHS[currentIndex >= 0 ? currentIndex : 0]);
  }
  const imageButton = document.getElementById("season2-board-download-image");
  if (imageButton) {
    imageButton.onclick = async () => {
      imageButton.disabled = true;
      try {
        let duesMonthIndex = getCurrentSeasonMonth();
        if (duesMonthIndex < 0) duesMonthIndex = 0;
        if (duesMonthIndex >= MONTHS.length) duesMonthIndex = MONTHS.length - 1;
        const currentMonth = MONTHS[duesMonthIndex];
        const currentFullyPaid = members.every((member) => {
          const ledger = ledgerMapForExport(member.id);
          return (Number(ledger[currentMonth]) || 0) >= MONTHLY_CONTRIBUTION;
        });
        if (currentFullyPaid && duesMonthIndex < MONTHS.length - 1) duesMonthIndex += 1;

        const duesMonth = MONTHS[duesMonthIndex];
        const duesRows = sortMembersById(members).map((member) => {
          const ledger = ledgerMapForExport(member.id);
          const paid = Number(ledger[duesMonth]) || 0;
          return {
            id: member.id,
            name: member.name,
            paid,
            due: Math.max(0, MONTHLY_CONTRIBUTION - paid)
          };
        });

        await exportTableAsImage("season2-board-table", duesMonthIndex, MONTHS, {
          title: "KL2 KURI — SEASON 2",
          year: YEAR,
          description: `${duesMonth} ${YEAR} dues`,
          fileName: `KL2_Kuri_${duesMonth}_${YEAR}_Dues.png`,
          duesOnly: true,
          duesRows,
          duesMonth
        });
      } finally {
        imageButton.disabled = false;
      }
    };
  }
  const winners = new Set(bookings.map((booking) => booking.winnerMemberId).filter(Boolean));
  const totals = Object.fromEntries(MONTHS.map((month) => [month, 0]));
  head.replaceChildren();
  body.replaceChildren();
  foot.replaceChildren();

  const headerRow = document.createElement("tr");
  ["ID", "Member", ...MONTHS.map((month) => month.slice(0, 3).toUpperCase()), "Total paid", "Lot"].forEach((label, index) => {
    const heading = document.createElement("th");
    heading.textContent = label;
    heading.className = "season2-sticky-heading";
    if (index >= 2 && index < 14 && MONTHS[index - 2] === MONTHS[getCurrentSeasonMonth()]) {
      heading.classList.add("season2-current-month");
    }
    headerRow.appendChild(heading);
  });
  head.appendChild(headerRow);

  sortMembersById(members).forEach((member) => {
    const ledger = ledgerMap.get(member.id) || emptyLedger(member.id);
    const row = document.createElement("tr");
    appendCell(row, member.id, "season2-member-id");
    appendCell(row, member.name, "season2-member-name");
    if (winners.has(member.id)) row.classList.add("lot-received-row");
    MONTHS.forEach((month) => {
      const paid = Number(ledger[month]) || 0;
      totals[month] += paid;
      const cell = appendCell(row, "", "season2-month-cell");
      const tile = document.createElement("button");
      tile.type = "button";
      tile.className = "season2-status-tile";
      const monthIndex = MONTHS.indexOf(month);
      if (paid >= MONTHLY_CONTRIBUTION) {
        tile.classList.add("paid");
        tile.innerHTML = `<span aria-hidden="true">✓</span><strong>${formatCurrency(paid)}</strong>`;
      } else if (paid > 0) {
        tile.classList.add("partial");
        tile.innerHTML = `<strong>${formatCurrency(paid)}</strong>`;
      } else if (monthIndex <= getCurrentSeasonMonth()) {
        tile.classList.add("overdue");
        tile.innerHTML = "<strong>—</strong>";
      } else {
        tile.classList.add("upcoming");
        tile.innerHTML = "<strong>—</strong>";
      }
      tile.setAttribute("aria-label", `${member.name}, ${month}, ${formatCurrency(paid)} paid`);
      tile.addEventListener("click", () => openSeason2PaymentDialog(db, member, month, paid, payments));
      cell.appendChild(tile);
    });
    appendCell(row, formatCurrency(getPaidAmount(ledger)), "season2-total-cell");
    appendCell(row, winners.has(member.id) ? "Winner" : "—", winners.has(member.id) ? "season2-winner" : "");
    body.appendChild(row);
  });

  const totalRow = document.createElement("tr");
  totalRow.className = "season2-total-row";
  appendCell(totalRow, "", "season2-sticky-heading");
  appendCell(totalRow, "Monthly total", "season2-sticky-heading");
  MONTHS.forEach((month) => appendCell(totalRow, formatCurrency(totals[month])));
  appendCell(totalRow, formatCurrency(Object.values(totals).reduce((sum, amount) => sum + amount, 0)));
  appendCell(totalRow, "");
  foot.appendChild(totalRow);
}

function openSeason2PaymentDialog(db, member, month, paid, payments) {
  const dialog = document.getElementById("season2-payment-dialog");
  const form = document.getElementById("season2-payment-dialog-form");
  if (!dialog || !form) return;
  const remaining = Math.max(0, MONTHLY_CONTRIBUTION - paid);
  document.getElementById("season2-payment-dialog-member").textContent = `${member.id} — ${member.name}`;
  document.getElementById("season2-payment-dialog-slot").textContent = member.id;
  document.getElementById("season2-payment-dialog-month").textContent = month;
  document.getElementById("season2-payment-dialog-paid").textContent = formatCurrency(paid);
  document.getElementById("season2-payment-dialog-remaining").textContent = formatCurrency(remaining);
  const amountInput = document.getElementById("season2-payment-dialog-amount");
  amountInput.value = remaining || "";
  amountInput.max = remaining || undefined;
  const dateInput = document.getElementById("season2-payment-dialog-date");
  dateInput.value = new Date().toISOString().slice(0, 10);
  document.getElementById("season2-payment-dialog-note").value = "";

  const history = document.getElementById("season2-payment-dialog-history");
  history.replaceChildren();
  const transactions = payments
    .filter((payment) => payment.memberId === member.id && payment.month === month)
    .sort((a, b) => (b.paymentDate || "").localeCompare(a.paymentDate || ""));
  if (transactions.length === 0) {
    history.textContent = "No transactions recorded.";
  } else {
    transactions.forEach((payment) => {
      const item = document.createElement("div");
      item.textContent = `${payment.paymentDate || ""} · ${formatCurrency(payment.amount)}${payment.note ? ` · ${payment.note}` : ""}`;
      history.appendChild(item);
    });
  }

  form.onsubmit = async (event) => {
    event.preventDefault();
    const amount = Number(amountInput.value);
    try {
      await addSeason2Payment(db, member, month, amount, dateInput.value, document.getElementById("season2-payment-dialog-note").value);
      showToast(`${member.name} — ${month}: payment saved`, "success");
      dialog.close();
    } catch (error) {
      showToast(error.message, "error");
    }
  };
  if (typeof dialog.showModal === "function") dialog.showModal();
  else dialog.setAttribute("open", "");
}

export function initSeason2Payments(db, members, payments) {
  const form = document.getElementById("season2-payment-form");
  const memberSelect = document.getElementById("season2-payment-member");
  const monthSelect = document.getElementById("season2-payment-month");
  const amountInput = document.getElementById("season2-payment-amount");
  const dateInput = document.getElementById("season2-payment-date");
  const noteInput = document.getElementById("season2-payment-note");
  const historyBody = document.getElementById("season2-payment-history");
  if (!form || !memberSelect || !monthSelect || !amountInput || !dateInput || !noteInput || !historyBody) return;

  const canManage = Boolean(auth.currentUser && !auth.currentUser.isAnonymous);
  form.hidden = !canManage;
  setupSeason2UpiPayment(members);
  populateMemberSelect(memberSelect, members, "Select a member");
  populateMonthSelect(monthSelect);
  if (!dateInput.value) dateInput.value = new Date().toISOString().slice(0, 10);

  const memberById = new Map(members.map((member) => [member.id, member]));
  historyBody.replaceChildren();
  sortPaymentsByMember(payments, memberById).forEach((payment) => {
    const row = document.createElement("tr");
    appendCell(row, payment.paymentDate);
    const member = memberById.get(payment.memberId);
    appendCell(row, `${payment.memberId} — ${member ? member.name : payment.memberName || ""}`);
    appendCell(row, payment.month);
    appendCell(row, formatCurrency(payment.amount));
    appendCell(row, payment.note || "");
    historyBody.appendChild(row);
  });
  if (payments.length === 0) {
    const row = document.createElement("tr");
    appendCell(row, "No Season 2 payments recorded yet.", "season2-empty-row");
    historyBody.appendChild(row);
  }

  form.onsubmit = async (event) => {
    event.preventDefault();
    const member = members.find((entry) => entry.id === memberSelect.value);
    const amount = Number(amountInput.value);
    const submitButton = form.querySelector('button[type="submit"]');
    if (submitButton) submitButton.disabled = true;
    try {
      await addSeason2Payment(db, member, monthSelect.value, amount, dateInput.value, noteInput.value);
      showToast(`Recorded ${formatCurrency(amount)} for ${member.name}.`, "success");
      form.reset();
      amountInput.value = String(MONTHLY_CONTRIBUTION);
      dateInput.value = new Date().toISOString().slice(0, 10);
      populateMemberSelect(memberSelect, members, "Select a member");
      populateMonthSelect(monthSelect);
    } catch (error) {
      console.error("Season 2 payment save failed:", error);
      showToast(`Payment could not be saved: ${error.message}`, "error");
    } finally {
      if (submitButton) submitButton.disabled = false;
    }
  };
}

export function initSeason2Members(db, members, ledgers, payments, bookings) {
  const select = document.getElementById("season2-profile-member");
  const container = document.getElementById("season2-member-profile");
  if (!select || !container) return;

  populateMemberSelect(select, members, "Choose a registered member");
  const renderProfile = () => {
    container.replaceChildren();
    const member = members.find((entry) => entry.id === select.value);
    if (!member) return;

    const ledger = ledgers.find((entry) => entry.memberId === member.id) || emptyLedger(member.id);
    const totalPaid = getPaidAmount(ledger);
    const currentMonth = getCurrentSeasonMonth();
    const expected = Math.max(0, currentMonth + 1) * MONTHLY_CONTRIBUTION;
    const due = Math.max(0, expected - totalPaid);
    const advance = Math.max(0, totalPaid - expected);
    const wonBooking = bookings.find((booking) => booking.winnerMemberId === member.id);
    const header = document.createElement("div");
    header.className = "season2-profile-header";
    const heading = document.createElement("h3");
    heading.textContent = member.name;
    const id = document.createElement("span");
    id.textContent = member.id;
    header.append(heading, id);
    container.appendChild(header);

    const canManage = Boolean(auth.currentUser && !auth.currentUser.isAnonymous);
    if (canManage) {
      const meta = document.createElement("p");
      meta.className = "season2-member-contact";
      const joinDate = member.joinDate
        ? new Date(`${member.joinDate}T12:00:00`).toLocaleDateString("en-IN")
        : "Not set";
      meta.textContent = `Phone: ${member.phone || "Not set"} · Joining date: ${joinDate}`;
      container.appendChild(meta);

      const actions = document.createElement("div");
      actions.className = "season2-profile-actions";
      const editButton = document.createElement("button");
      editButton.type = "button";
      editButton.className = "btn-secondary";
      editButton.textContent = "Edit member profile";
      actions.appendChild(editButton);
      container.appendChild(actions);

      const editForm = document.createElement("form");
      editForm.className = "history-card season2-profile-editor";
      editForm.hidden = true;
      const formTitle = document.createElement("h3");
      formTitle.textContent = "Update member details";
      editForm.appendChild(formTitle);

      const nameInput = document.createElement("input");
      nameInput.type = "text";
      nameInput.value = member.name;
      nameInput.maxLength = 100;
      nameInput.required = true;
      const nameLabel = document.createElement("label");
      nameLabel.textContent = "Member name";
      nameLabel.appendChild(nameInput);
      editForm.appendChild(nameLabel);

      const phoneInput = document.createElement("input");
      phoneInput.type = "tel";
      phoneInput.value = member.phone || "";
      phoneInput.maxLength = 20;
      phoneInput.placeholder = "+91 98765 43210";
      const phoneLabel = document.createElement("label");
      phoneLabel.textContent = "Phone number";
      phoneLabel.appendChild(phoneInput);
      editForm.appendChild(phoneLabel);

      const dateInput = document.createElement("input");
      dateInput.type = "date";
      dateInput.value = member.joinDate || `${YEAR}-01-01`;
      const dateLabel = document.createElement("label");
      dateLabel.textContent = "Membership / joining date";
      dateLabel.appendChild(dateInput);
      editForm.appendChild(dateLabel);

      const formActions = document.createElement("div");
      formActions.className = "season2-profile-edit-actions";
      const saveButton = document.createElement("button");
      saveButton.type = "submit";
      saveButton.className = "btn-primary";
      saveButton.textContent = "Save changes";
      const cancelButton = document.createElement("button");
      cancelButton.type = "button";
      cancelButton.className = "btn-secondary";
      cancelButton.textContent = "Cancel";
      formActions.append(saveButton, cancelButton);
      editForm.appendChild(formActions);
      container.appendChild(editForm);

      editButton.onclick = () => {
        editForm.hidden = !editForm.hidden;
        if (!editForm.hidden) nameInput.focus();
      };
      cancelButton.onclick = () => {
        editForm.hidden = true;
      };
      editForm.onsubmit = async (event) => {
        event.preventDefault();
        const name = nameInput.value.trim();
        const phone = phoneInput.value.trim();
        const phoneDigits = phone.replace(/\D/g, "");
        if (!name) {
          showToast("Member name is required.", "error");
          return;
        }
        if (phoneDigits && phoneDigits.length !== 10 && !(phoneDigits.length === 12 && phoneDigits.startsWith("91"))) {
          showToast("Enter a valid 10-digit phone number, optionally with +91.", "error");
          return;
        }

        saveButton.disabled = true;
        try {
          await updateDoc(doc(db, "season2Members", member.id), {
            name,
            phone,
            joinDate: dateInput.value || `${YEAR}-01-01`
          });
          showToast("Member profile updated.", "success");
        } catch (error) {
          console.error("Season 2 member update failed:", error);
          showToast(`Profile update failed: ${error.message}`, "error");
        } finally {
          saveButton.disabled = false;
        }
      };

      const whatsappNumber = getWhatsappNumber(member.phone);
      const reminder = document.createElement("section");
      reminder.className = "season2-whatsapp-reminder";
      const reminderLabel = document.createElement("label");
      reminderLabel.textContent = "WhatsApp repayment reminder";
      const messageInput = document.createElement("textarea");
      messageInput.rows = 2;
      messageInput.value = DEFAULT_REPAYMENT_MESSAGE;
      reminderLabel.appendChild(messageInput);
      const sendLink = document.createElement("a");
      sendLink.className = "btn-primary";
      sendLink.textContent = whatsappNumber ? "Open WhatsApp" : "Add a valid phone number to use WhatsApp";
      sendLink.setAttribute("target", "_blank");
      sendLink.setAttribute("rel", "noopener noreferrer");
      if (whatsappNumber) {
        const updateWhatsappLink = () => {
          sendLink.href = `https://wa.me/${whatsappNumber}?text=${encodeURIComponent(messageInput.value)}`;
        };
        messageInput.addEventListener("input", updateWhatsappLink);
        updateWhatsappLink();
      } else {
        sendLink.href = "#";
        sendLink.classList.add("is-disabled");
        sendLink.setAttribute("aria-disabled", "true");
        sendLink.addEventListener("click", (event) => event.preventDefault());
      }
      reminder.append(reminderLabel, sendLink);
      container.appendChild(reminder);
    }

    const statGrid = document.createElement("div");
    statGrid.className = "season2-stat-grid";
    renderSeason2Stats(statGrid, [
      { label: "Total paid", value: formatCurrency(totalPaid), detail: "2027 contributions" },
      { label: "Outstanding due", value: formatCurrency(due), detail: "Through current month" },
      { label: "Advance balance", value: formatCurrency(advance), detail: "Paid ahead" },
      { label: "Lot status", value: wonBooking ? "Winner" : "Pending", detail: wonBooking ? `${wonBooking.month} · Lot ${wonBooking.lotNumber}` : "No lot received yet" }
    ]);
    container.appendChild(statGrid);

    const ledgerCard = document.createElement("section");
    ledgerCard.className = "history-card";
    const ledgerTitle = document.createElement("h3");
    ledgerTitle.textContent = "Monthly contribution status";
    ledgerCard.appendChild(ledgerTitle);
    const ledgerGrid = document.createElement("div");
    ledgerGrid.className = "season2-ledger-grid";
    MONTHS.forEach((month, index) => {
      const paid = Number(ledger[month]) || 0;
      const item = document.createElement("div");
      item.className = "season2-ledger-item";
      if (paid >= MONTHLY_CONTRIBUTION) item.classList.add("status-paid");
      else if (paid > 0) item.classList.add("status-partial");
      else if (index <= currentMonth) item.classList.add("status-due");
      const name = document.createElement("span");
      name.textContent = month.slice(0, 3).toUpperCase();
      const amount = document.createElement("strong");
      amount.textContent = formatCurrency(paid);
      item.append(name, amount);
      ledgerGrid.appendChild(item);
    });
    ledgerCard.appendChild(ledgerGrid);
    container.appendChild(ledgerCard);

    const historyCard = document.createElement("section");
    historyCard.className = "history-card season2-profile-history";
    const historyTitle = document.createElement("h3");
    historyTitle.textContent = "Payment history";
    historyCard.appendChild(historyTitle);
    const memberPayments = payments
      .filter((payment) => payment.memberId === member.id)
      .sort((a, b) => (b.paymentDate || "").localeCompare(a.paymentDate || ""));
    const historyList = document.createElement("div");
    historyList.className = "season2-payment-list";
    memberPayments.forEach((payment) => {
      const item = document.createElement("div");
      item.className = "season2-payment-item";
      const description = document.createElement("span");
      description.textContent = `${payment.month} · ${payment.paymentDate} · ${payment.note || "Contribution"}`;
      const amount = document.createElement("strong");
      amount.textContent = formatCurrency(payment.amount);
      item.append(description, amount);
      historyList.appendChild(item);
    });
    if (memberPayments.length === 0) historyList.textContent = "No payments recorded for this member.";
    historyCard.appendChild(historyList);
    container.appendChild(historyCard);
  };

  select.onchange = renderProfile;
  renderProfile();
}

export function initSeason2Lots(db, members, bookings) {
  const tableBody = document.getElementById("season2-lot-table");
  const stats = document.getElementById("season2-lot-stats");
  if (!tableBody || !stats) return;

  const memberById = new Map(members.map((member) => [member.id, member]));
  const bookingMap = new Map(bookings.map((booking) => [booking.id, booking]));
  const priorWinners = new Set(bookings
    .map((booking) => booking.winnerMemberId)
    .filter(Boolean));
  const completed = bookings.filter((booking) => booking.winnerMemberId).length;
  const waiting = bookings.filter((booking) =>
    !booking.winnerMemberId && (booking.requestMemberIds || []).length > 1
  ).length;
  renderSeason2Stats(stats, [
    { label: "Lots this season", value: "36", detail: "Three for each month" },
    { label: "Confirmed winners", value: completed, detail: "₹12,000 payout per lot" },
    { label: "Draws pending", value: waiting, detail: "Multiple eligible requests" },
    { label: "Lots remaining", value: 36 - completed, detail: "Unconfirmed awards" }
  ]);
  tableBody.replaceChildren();

  const canManage = Boolean(auth.currentUser && !auth.currentUser.isAnonymous);
  MONTHS.forEach((month, monthIndex) => {
    [1, 2, 3].forEach((lotNumber) => {
      const booking = bookingMap.get(slotId(monthIndex, lotNumber));
      if (!booking) return;

      const row = document.createElement("tr");
      appendCell(row, month);
      appendCell(row, `Lot ${lotNumber}`);
      const requests = booking.requestMemberIds || [];
      const requestedMembers = requests
        .map((memberId) => memberById.get(memberId))
        .filter(Boolean);
      const unknownRequests = requests.filter((memberId) => !memberById.has(memberId));
      const requestLabels = [
        ...sortMembersById(requestedMembers).map((member) => `${member.id} — ${member.name}`),
        ...unknownRequests
      ];
      appendCell(row, requestLabels.join(", ") || "No bookings");
      const winner = memberById.get(booking.winnerMemberId);
      appendCell(row, winner ? `${winner.id} — ${winner.name}` : "Pending");
      appendCell(row, winner ? formatCurrency(booking.payoutAmount || LOT_PAYOUT) : "—");

      const actionCell = document.createElement("td");
      if (canManage && !winner) {
        const controls = document.createElement("div");
        controls.className = "season2-lot-actions";

        const eligibleMembers = sortMembersById(members).filter((member) =>
          !requests.includes(member.id) &&
          !priorWinners.has(member.id)
        );
        if (eligibleMembers.length > 0) {
          const memberSelect = document.createElement("select");
          memberSelect.className = "custom-select season2-lot-member-select";
          memberSelect.setAttribute("aria-label", `Add booking for ${month} Lot ${lotNumber}`);
          memberSelect.appendChild(new Option("Add member...", ""));
          eligibleMembers.forEach((member) => {
            memberSelect.appendChild(new Option(`${member.id} — ${member.name}`, member.id));
          });

          const addButton = document.createElement("button");
          addButton.type = "button";
          addButton.className = "btn-secondary season2-lot-action-button";
          addButton.textContent = "Add booking";
          addButton.addEventListener("click", async () => {
            const memberId = memberSelect.value;
            if (!memberId) {
              showToast("Select a member to add a booking.", "error");
              memberSelect.focus();
              return;
            }
            addButton.disabled = true;
            memberSelect.disabled = true;
            try {
              await addBooking(db, booking, memberId);
              const member = memberById.get(memberId);
              showToast(`${member ? member.name : memberId} added to ${month} Lot ${lotNumber}.`, "success");
            } catch (error) {
              console.error("Season 2 lot booking failed:", error);
              showToast(`Booking could not be added: ${error.message}`, "error");
              addButton.disabled = false;
              memberSelect.disabled = false;
            }
          });
          controls.append(memberSelect, addButton);
        }

        if (requests.length > 0) {
          const action = document.createElement("button");
          action.type = "button";
          action.className = requests.length === 1 ? "btn-secondary season2-lot-action-button" : "btn-primary season2-lot-action-button";
          action.textContent = requests.length === 1 ? "Confirm booking" : "Draw winner";
          action.addEventListener("click", async () => {
            action.disabled = true;
            try {
              const winnerId = requests.length === 1
                ? await confirmSingleBooking(db, booking)
                : await drawBooking(db, booking);
              const selectedWinner = memberById.get(winnerId);
              showToast(`${selectedWinner ? selectedWinner.name : winnerId} confirmed for ${month} Lot ${lotNumber}.`, "success");
            } catch (error) {
              console.error("Season 2 lot confirmation failed:", error);
              showToast(`Lot could not be confirmed: ${error.message}`, "error");
              action.disabled = false;
            }
          });
          controls.appendChild(action);
        }

        if (controls.childElementCount === 0) {
          controls.textContent = "No eligible members";
        }
        actionCell.appendChild(controls);
      } else if (winner) {
        actionCell.textContent = "Confirmed";
      } else {
        actionCell.textContent = "Manager login required";
      }
      row.appendChild(actionCell);
      tableBody.appendChild(row);
    });
  });
}

export function initSeason2Dashboard(members, ledgers, bookings) {
  const stats = document.getElementById("season2-dashboard-stats");
  const tableBody = document.getElementById("season2-month-summary");
  if (!stats || !tableBody) return;

  const ledgerMap = new Map(ledgers.map((ledger) => [ledger.memberId, ledger]));
  const monthlyCollections = Object.fromEntries(MONTHS.map((month) => [month, 0]));
  members.forEach((member) => {
    const ledger = ledgerMap.get(member.id) || {};
    MONTHS.forEach((month) => {
      monthlyCollections[month] += Number(ledger[month]) || 0;
    });
  });

  const totalCollected = Object.values(monthlyCollections).reduce((sum, value) => sum + value, 0);
  const totalPayouts = bookings.reduce((sum, booking) =>
    sum + (booking.winnerMemberId ? Number(booking.payoutAmount) || LOT_PAYOUT : 0), 0);
  const currentMonth = getCurrentSeasonMonth();
  const outstanding = members.reduce((sum, member) => {
    const ledger = ledgerMap.get(member.id) || {};
    for (let index = 0; index <= currentMonth; index++) {
      sum += Math.max(0, MONTHLY_CONTRIBUTION - (Number(ledger[MONTHS[index]]) || 0));
    }
    return sum;
  }, 0);
  const drawn = bookings.filter((booking) => booking.winnerMemberId).length;
  const runningBalance = totalCollected - totalPayouts;

  renderSeason2Stats(stats, [
    { label: "Registered members", value: members.length, detail: "Season 2 roster" },
    { label: "Total collected", value: formatCurrency(totalCollected), detail: "Across all 12 months" },
    { label: "Outstanding dues", value: formatCurrency(outstanding), detail: "Through current month" },
    { label: "Fund balance", value: formatCurrency(runningBalance), detail: "Collections less payouts" },
    { label: "Lot progress", value: `${drawn} / 36`, detail: `${Math.round((drawn / 36) * 100)}% confirmed` }
  ]);

  tableBody.replaceChildren();
  let runningTotal = 0;
  MONTHS.forEach((month) => {
    const monthPayouts = bookings
      .filter((booking) => booking.month === month && booking.winnerMemberId)
      .reduce((sum, booking) => sum + (Number(booking.payoutAmount) || LOT_PAYOUT), 0);
    runningTotal += monthlyCollections[month] - monthPayouts;
    const row = document.createElement("tr");
    appendCell(row, month);
    appendCell(row, formatCurrency(monthlyCollections[month]));
    appendCell(row, formatCurrency(members.length * MONTHLY_CONTRIBUTION));
    appendCell(row, formatCurrency(monthPayouts));
    appendCell(row, formatCurrency(runningTotal));
    tableBody.appendChild(row);
  });
}

function getSeason2Report(reportType, members, ledgers, payments, bookings) {
  const ledgerMap = new Map(ledgers.map((ledger) => [ledger.memberId, ledger]));
  const memberById = new Map(members.map((member) => [member.id, member]));
  const currentMonth = getCurrentSeasonMonth();

  if (reportType === "dues") {
    const rows = sortMembersById(members).map((member) => {
      const ledger = ledgerMap.get(member.id) || {};
      let due = 0;
      const overdue = [];
      for (let index = 0; index <= currentMonth; index++) {
        const month = MONTHS[index];
        const monthDue = Math.max(0, MONTHLY_CONTRIBUTION - (Number(ledger[month]) || 0));
        if (monthDue > 0) {
          due += monthDue;
          overdue.push(month);
        }
      }
      return [member.id, member.name, formatCurrency(due), overdue.join(", ") || "—"];
    });
    return { title: "Outstanding dues", headers: ["Member ID", "Member", "Due", "Months"], rows };
  }

  if (reportType === "payments") {
    const rows = sortPaymentsByMember(payments, memberById)
      .map((payment) => [
        payment.paymentDate || "",
        payment.memberId,
        (memberById.get(payment.memberId) || {}).name || payment.memberName || "",
        payment.month,
        formatCurrency(payment.amount),
        payment.note || ""
      ]);
    return { title: "Payment history", headers: ["Date", "Member ID", "Member", "Month", "Amount", "Note"], rows };
  }

  if (reportType === "lots") {
    const rows = [...bookings]
      .sort((a, b) => (a.monthNumber || 0) - (b.monthNumber || 0) || a.lotNumber - b.lotNumber)
      .map((booking) => {
        const winner = memberById.get(booking.winnerMemberId);
        const requestNames = (booking.requestMemberIds || [])
          .map((memberId) => {
            const member = memberById.get(memberId);
            return member || { id: memberId, name: memberId };
          })
          .sort((a, b) => {
            if (!memberById.has(a.id) && !memberById.has(b.id)) {
              return String(a.id || "").localeCompare(String(b.id || ""), undefined, { numeric: true });
            }
            if (!memberById.has(a.id)) return 1;
            if (!memberById.has(b.id)) return -1;
            const personA = getMemberPersonSortKey(a);
            const personB = getMemberPersonSortKey(b);
            const nameDifference = personA.base.localeCompare(personB.base, undefined, { sensitivity: "base" });
            if (nameDifference !== 0) return nameDifference;
            if (personA.slot !== personB.slot) return personA.slot - personB.slot;
            return String(a.id || "").localeCompare(String(b.id || ""), undefined, { numeric: true });
          })
          .map((member) => member.name)
          .join(", ");
        return [
          booking.month,
          `Lot ${booking.lotNumber}`,
          requestNames || "No bookings",
          winner ? `${winner.id} — ${winner.name}` : "Pending",
          winner ? formatCurrency(booking.payoutAmount || LOT_PAYOUT) : "—",
          booking.drawnAt || "—"
        ];
      });
    return { title: "Lot drawing history", headers: ["Month", "Lot", "Requests", "Winner", "Payout", "Drawn at"], rows };
  }

  const rows = sortMembersById(members).map((member) => {
    const ledger = ledgerMap.get(member.id) || emptyLedger(member.id);
    return [
      member.id,
      member.name,
      ...MONTHS.map((month) => formatCurrency(ledger[month])),
      formatCurrency(getPaidAmount(ledger))
    ];
  });
  return {
    title: "Member contributions",
    headers: ["Member ID", "Member", ...MONTHS, "Total paid"],
    rows
  };
}

export function initSeason2Reports(members, ledgers, payments, bookings) {
  const typeSelect = document.getElementById("season2-report-type");
  const head = document.getElementById("season2-report-head");
  const body = document.getElementById("season2-report-body");
  const csvButton = document.getElementById("season2-report-csv");
  const pdfButton = document.getElementById("season2-report-pdf");
  if (!typeSelect || !head || !body || !csvButton || !pdfButton) return;

  let currentReport = getSeason2Report(typeSelect.value, members, ledgers, payments, bookings);
  const render = () => {
    currentReport = getSeason2Report(typeSelect.value, members, ledgers, payments, bookings);
    head.replaceChildren();
    body.replaceChildren();

    const headerRow = document.createElement("tr");
    currentReport.headers.forEach((label) => {
      const cell = document.createElement("th");
      cell.textContent = label;
      headerRow.appendChild(cell);
    });
    head.appendChild(headerRow);
    currentReport.rows.forEach((data) => {
      const row = document.createElement("tr");
      data.forEach((value) => appendCell(row, value));
      body.appendChild(row);
    });
    if (currentReport.rows.length === 0) {
      const row = document.createElement("tr");
      const empty = appendCell(row, "No records available for this report.");
      empty.colSpan = currentReport.headers.length;
      body.appendChild(row);
    }
  };

  typeSelect.onchange = render;
  csvButton.onclick = () => {
    try {
      const rows = currentReport.rows.map((row) => row.map((value) => String(value).replace(/"/g, '""')));
      exportCSV(`KL2_Season_2_${typeSelect.value}`, currentReport.headers, rows);
    } catch (error) {
      console.error("Season 2 CSV export failed:", error);
      showToast(`CSV export failed: ${error.message}`, "error");
    }
  };
  pdfButton.onclick = () => {
    try {
      exportPDF(
        `KL2_Season_2_${typeSelect.value}`,
        `KL2 Kuri Season 2 - ${currentReport.title}`,
        `Generated ${new Date().toLocaleDateString("en-IN")}`,
        currentReport.headers,
        currentReport.rows
      );
    } catch (error) {
      console.error("Season 2 PDF export failed:", error);
      showToast(`PDF export failed: ${error.message}`, "error");
    }
  };
  render();
}
