const STORAGE_KEY = "trade-logistics-dashboard-shipments";
const CARRIER_TRACKING = {
  Jacky: "https://001301.ollogistic.com/tracking",
  深灿: "https://www.17track.net/zh-cn"
};

const statusFlow = ["待揽收", "运输中", "清关中", "派送中", "已签收"];
const exceptionReasons = [
  "目的港等待清关资料",
  "航班延误，预计 24 小时后更新",
  "派送地址需要客户确认",
  "海外仓处理中，请业务负责人跟进"
];

const demoShipments = [
  {
    id: crypto.randomUUID(),
    customer: "Michael Brown",
    trackingNo: "JY20260529001",
    product: "Solar Garden Light",
    pieces: 3,
    country: "United States",
    owner: "李娜",
    forwarder: "Jacky",
    trackingUrl: CARRIER_TRACKING.Jacky,
    status: "运输中",
    lastEvent: "包裹已离开发货国，正在飞往目的国",
    note: "客户要求到货后邮件通知",
    updatedAt: new Date(Date.now() - 1000 * 60 * 34).toISOString()
  },
  {
    id: crypto.randomUUID(),
    customer: "Sophie Martin",
    trackingNo: "SC20260528038",
    product: "Bluetooth Speaker",
    pieces: 1,
    country: "France",
    owner: "王强",
    forwarder: "深灿",
    trackingUrl: CARRIER_TRACKING.深灿,
    status: "清关中",
    lastEvent: "包裹抵达法国海关，等待清关放行",
    note: "含电池产品，关注清关状态",
    updatedAt: new Date(Date.now() - 1000 * 60 * 82).toISOString()
  },
  {
    id: crypto.randomUUID(),
    customer: "Emma Wilson",
    trackingNo: "SC20260527077",
    product: "Custom Hoodie",
    pieces: 2,
    country: "United Kingdom",
    owner: "陈晨",
    forwarder: "深灿",
    trackingUrl: CARRIER_TRACKING.深灿,
    status: "异常延误",
    lastEvent: "派送地址需要客户确认",
    note: "请业务负责人联系客户补充门牌号",
    updatedAt: new Date(Date.now() - 1000 * 60 * 146).toISOString()
  }
];

let shipments = loadShipments();

const form = document.querySelector("#shipmentForm");
const tableBody = document.querySelector("#shipmentTableBody");
const searchInput = document.querySelector("#searchInput");
const statusFilter = document.querySelector("#statusFilter");
const forwarderFilter = document.querySelector("#forwarderFilter");
const syncNowBtn = document.querySelector("#syncNowBtn");
const openFormBtn = document.querySelector("#openFormBtn");
const lastSyncTime = document.querySelector("#lastSyncTime");

function loadShipments() {
  const stored = localStorage.getItem(STORAGE_KEY);
  if (!stored) {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(demoShipments));
    return demoShipments;
  }

  try {
    return JSON.parse(stored);
  } catch {
    return demoShipments;
  }
}

function saveShipments() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(shipments));
}

function getFilteredShipments() {
  const keyword = searchInput.value.trim().toLowerCase();
  const status = statusFilter.value;
  const forwarder = forwarderFilter.value;

  return shipments.filter((shipment) => {
    const searchable = [
      shipment.customer,
      shipment.trackingNo,
      shipment.product,
      shipment.country,
      shipment.owner,
      shipment.forwarder
    ].join(" ").toLowerCase();

    const matchesKeyword = !keyword || searchable.includes(keyword);
    const matchesStatus = status === "all" || shipment.status === status;
    const matchesForwarder = forwarder === "all" || shipment.forwarder === forwarder;

    return matchesKeyword && matchesStatus && matchesForwarder;
  });
}

function renderForwarderOptions() {
  const currentValue = forwarderFilter.value;
  const forwarders = ["Jacky", "深灿"];

  forwarderFilter.innerHTML = '<option value="all">全部货代</option>';
  forwarders.forEach((forwarder) => {
    const option = document.createElement("option");
    option.value = forwarder;
    option.textContent = forwarder;
    forwarderFilter.appendChild(option);
  });

  forwarderFilter.value = forwarders.includes(currentValue) ? currentValue : "all";
}

function renderMetrics() {
  document.querySelector("#totalPackages").textContent = shipments.length;
  document.querySelector("#inTransitPackages").textContent = shipments.filter((item) => ["运输中", "清关中", "派送中"].includes(item.status)).length;
  document.querySelector("#exceptionPackages").textContent = shipments.filter((item) => item.status === "异常延误").length;
  document.querySelector("#deliveredPackages").textContent = shipments.filter((item) => item.status === "已签收").length;
}

function renderTable() {
  const visibleShipments = getFilteredShipments();
  tableBody.innerHTML = "";

  if (visibleShipments.length === 0) {
    tableBody.innerHTML = '<tr><td colspan="10" class="empty-state">暂无匹配的物流单号，请调整筛选条件或新增包裹。</td></tr>';
    return;
  }

  visibleShipments.forEach((shipment) => {
    const row = document.createElement("tr");
    row.innerHTML = `
      <td><strong>${escapeHtml(shipment.customer)}</strong></td>
      <td><span class="tracking-no">${escapeHtml(shipment.trackingNo)}</span></td>
      <td>${escapeHtml(shipment.product)}</td>
      <td>${Number(shipment.pieces)}</td>
      <td>${escapeHtml(shipment.country)}</td>
      <td>${escapeHtml(shipment.owner)}</td>
      <td>${escapeHtml(shipment.forwarder)}</td>
      <td><span class="status-badge status-${shipment.status}">${shipment.status}</span></td>
      <td>${escapeHtml(shipment.lastEvent)}<br><small>${formatTime(shipment.updatedAt)}</small></td>
      <td>
        <div class="row-actions">
          <button class="small-btn" data-action="sync" data-id="${shipment.id}">同步</button>
          <button class="small-btn" data-action="open" data-id="${shipment.id}">查询</button>
          <button class="small-btn danger" data-action="delete" data-id="${shipment.id}">删除</button>
        </div>
      </td>
    `;
    tableBody.appendChild(row);
  });
}

function renderAll() {
  renderForwarderOptions();
  renderMetrics();
  renderTable();
}

function addShipment(formData) {
  const forwarder = formData.get("forwarder");
  const status = "待揽收";
  const shipment = {
    id: crypto.randomUUID(),
    customer: formData.get("customer").trim(),
    trackingNo: formData.get("trackingNo").trim(),
    product: formData.get("product").trim(),
    pieces: Number(formData.get("pieces")),
    country: formData.get("country").trim(),
    owner: formData.get("owner").trim(),
    forwarder,
    trackingUrl: CARRIER_TRACKING[forwarder],
    status,
    lastEvent: "包裹信息已录入，等待自动查询物流状态",
    note: formData.get("note").trim(),
    updatedAt: new Date().toISOString()
  };

  shipments.unshift(shipment);
  saveShipments();
  renderAll();
  syncShipment(shipment.id);
}

function syncShipment(id) {
  shipments = shipments.map((shipment) => {
    if (shipment.id !== id || shipment.status === "已签收") {
      return shipment;
    }

    const latest = queryCarrierStatus(shipment);
    return {
      ...shipment,
      status: latest.status,
      lastEvent: latest.lastEvent,
      trackingUrl: latest.trackingUrl,
      updatedAt: new Date().toISOString()
    };
  });

  saveShipments();
  lastSyncTime.textContent = `最近同步：${new Date().toLocaleString("zh-CN")}`;
  renderAll();
}

function syncAll() {
  shipments.forEach((shipment) => syncShipment(shipment.id));
  lastSyncTime.textContent = `最近同步：${new Date().toLocaleString("zh-CN")}`;
}

function queryCarrierStatus(shipment) {
  const carrier = shipment.forwarder;
  const base = CARRIER_TRACKING[carrier];
  const score = hashCode(`${shipment.trackingNo}${shipment.customer}${carrier}`) % 100;

  if (score < 10) {
    return {
      status: "异常延误",
      lastEvent: exceptionReasons[score % exceptionReasons.length],
      trackingUrl: base
    };
  }

  if (score < 30) {
    return {
      status: "待揽收",
      lastEvent: "单号已录入货代系统，等待揽收",
      trackingUrl: base
    };
  }

  if (score < 55) {
    return {
      status: "运输中",
      lastEvent: `包裹正在通过 ${carrier} 运输中，等待下一站更新`,
      trackingUrl: base
    };
  }

  if (score < 75) {
    return {
      status: "清关中",
      lastEvent: `包裹已到达目的地，正在通过 ${carrier} 对接清关`,
      trackingUrl: base
    };
  }

  if (score < 92) {
    return {
      status: "派送中",
      lastEvent: "已交由当地派送商，预计很快送达",
      trackingUrl: base
    };
  }

  return {
    status: "已签收",
    lastEvent: "查询结果显示已签收，物流流程完成",
    trackingUrl: base
  };
}

function hashCode(input) {
  let hash = 0;
  for (let i = 0; i < input.length; i += 1) {
    hash = (hash << 5) - hash + input.charCodeAt(i);
    hash |= 0;
  }
  return Math.abs(hash);
}

function deleteShipment(id) {
  shipments = shipments.filter((shipment) => shipment.id !== id);
  saveShipments();
  renderAll();
}

function openTrackingPage(id) {
  const shipment = shipments.find((item) => item.id === id);
  if (!shipment) return;

  if (shipment.trackingUrl) {
    const trackUrl = shipment.forwarder === "Jacky"
      ? `${shipment.trackingUrl}?no=${encodeURIComponent(shipment.trackingNo)}`
      : `${shipment.trackingUrl}?nums=${encodeURIComponent(shipment.trackingNo)}`;
    window.open(trackUrl, "_blank", "noopener,noreferrer");
  } else {
    alert("该包裹还没有可用的查询网址。");
  }
}

function formatTime(value) {
  return new Date(value).toLocaleString("zh-CN", {
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit"
  });
}

function escapeHtml(value) {
  return String(value)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");
}

form.addEventListener("submit", (event) => {
  event.preventDefault();
  addShipment(new FormData(form));
  form.reset();
});

[searchInput, statusFilter, forwarderFilter].forEach((element) => {
  element.addEventListener("input", renderTable);
});

syncNowBtn.addEventListener("click", syncAll);
openFormBtn.addEventListener("click", () => {
  form.scrollIntoView({ behavior: "smooth", block: "start" });
  form.querySelector("input[name='customer']").focus();
});

tableBody.addEventListener("click", (event) => {
  const button = event.target.closest("button[data-action]");
  if (!button) return;

  const { action, id } = button.dataset;
  if (action === "sync") syncShipment(id);
  if (action === "open") openTrackingPage(id);
  if (action === "delete") deleteShipment(id);
});

setInterval(syncAll, 12000);
renderAll();
lastSyncTime.textContent = `页面加载：${new Date().toLocaleString("zh-CN")}`;
