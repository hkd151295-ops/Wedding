import { DEFAULT_CONFIG } from "../config.js";
import {
  initBackend,
  isSupabaseActive,
  fetchSiteConfig,
  fetchWishes,
  fetchSentGifts,
  fetchStats,
  adminVerify,
  adminGetRsvps,
  adminDeleteWish,
  adminDeleteRsvp,
  adminSaveConfig,
  adminChangePasscode,
  uploadMediaFile
} from "./supabase-client.js";

const PHOTO_LABELS = {
  heroArch: "Ảnh chính khung vòm (Hero)",
  avatar: "Ảnh đại diện tròn thanh công cụ",
  trioLeft: "Bộ 3 ảnh Thư Mời - Trái",
  trioCenter: "Bộ 3 ảnh Thư Mời - Giữa",
  trioRight: "Bộ 3 ảnh Thư Mời - Phải",
  collageTallLeft: "Ảnh dọc lớn Collage Trái",
  collageRightTop: "Ảnh Collage Phải - Trên",
  collageRightBottom: "Ảnh Collage Phải - Dưới",
  gridTopLeft: "Lưới 2x2 - Trên Trái",
  gridTopRight: "Lưới 2x2 - Trên Phải",
  gridBottomLeft: "Lưới 2x2 - Dưới Trái",
  gridBottomRight: "Lưới 2x2 - Dưới Phải",
  landscape1: "Ảnh ngang 1 (Dải màu giữa)",
  landscape2: "Ảnh ngang 2 (Dải màu giữa)",
  fullBleedCountdown: "Ảnh toàn màn hình (Đồng hồ đếm ngược)",
  familyPortrait: "Ảnh cuối khung LOVE (Trên form RSVP)"
};

let passcode = "";
let currentConfig = null;
let rsvps = [];
let wishes = [];
let gifts = [];

function toast(msg) {
  const el = document.getElementById("admin-toast");
  if (!el) return;
  el.textContent = msg;
  el.classList.add("show");
  clearTimeout(toast._t);
  toast._t = setTimeout(() => el.classList.remove("show"), 2600);
}

function esc(s) {
  return String(s ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

async function loadAllData() {
  const [cfg, wishList, giftList, stats, rsvpList] = await Promise.all([
    fetchSiteConfig(),
    fetchWishes(),
    fetchSentGifts(),
    fetchStats(),
    adminGetRsvps(passcode)
  ]);

  currentConfig = cfg;
  wishes = wishList;
  gifts = giftList;
  rsvps = rsvpList;

  const totalGuests = rsvps.filter((r) => r.attending).reduce((sum, r) => sum + (Number(r.guest_count) || 1), 0);
  document.getElementById("stat-views").textContent = String(stats.views_count ?? 0);
  document.getElementById("stat-likes").textContent = String(stats.likes_count ?? 0);
  document.getElementById("stat-rsvp-guests").textContent = String(totalGuests);
  document.getElementById("stat-wishes").textContent = String(wishes.length);
  document.getElementById("stat-gifts").textContent = String(gifts.length);

  renderRsvps();
  renderWishes();
  renderGifts();
  fillConfigForm(cfg);
  renderPhotosEditor(cfg);
}

function renderRsvps() {
  const tbody = document.getElementById("rsvp-tbody");
  if (!rsvps.length) {
    tbody.innerHTML = `<tr><td colspan="5" style="color:#6b7280;text-align:center;">Chưa có khách nào xác nhận.</td></tr>`;
    return;
  }
  tbody.innerHTML = rsvps
    .map(
      (r) => `<tr>
      <td><strong>${esc(r.guest_name)}</strong></td>
      <td>${r.attending ? '<span class="badge badge-yes">Tham dự</span>' : '<span class="badge badge-no">Bận</span>'}</td>
      <td>${r.attending ? esc(r.guest_count) : 0}</td>
      <td>${esc(new Date(r.created_at).toLocaleString("vi-VN"))}</td>
      <td><button class="btn btn-danger" data-del-rsvp="${esc(r.id)}">Xóa</button></td>
    </tr>`
    )
    .join("");

  tbody.querySelectorAll("[data-del-rsvp]").forEach((btn) => {
    btn.addEventListener("click", async () => {
      await adminDeleteRsvp(passcode, btn.dataset.delRsvp);
      toast("Đã xóa xác nhận");
      await loadAllData();
    });
  });
}

function renderWishes() {
  const tbody = document.getElementById("wishes-tbody");
  if (!wishes.length) {
    tbody.innerHTML = `<tr><td colspan="4" style="color:#6b7280;text-align:center;">Chưa có lời chúc nào.</td></tr>`;
    return;
  }
  tbody.innerHTML = wishes
    .map(
      (w) => `<tr>
      <td><strong>${esc(w.sender_name)}</strong></td>
      <td>${esc(w.content)}</td>
      <td>${esc(new Date(w.created_at).toLocaleString("vi-VN"))}</td>
      <td><button class="btn btn-danger" data-del-wish="${esc(w.id)}">Xóa</button></td>
    </tr>`
    )
    .join("");

  tbody.querySelectorAll("[data-del-wish]").forEach((btn) => {
    btn.addEventListener("click", async () => {
      await adminDeleteWish(passcode, btn.dataset.delWish);
      toast("Đã xóa lời chúc");
      await loadAllData();
    });
  });
}

function renderGifts() {
  const tbody = document.getElementById("gifts-tbody");
  if (!gifts.length) {
    tbody.innerHTML = `<tr><td colspan="4" style="color:#6b7280;text-align:center;">Chưa có quà mừng nào.</td></tr>`;
    return;
  }
  tbody.innerHTML = gifts
    .map(
      (g) => `<tr>
      <td><strong>${esc(g.sender_name)}</strong></td>
      <td style="display:flex;align-items:center;gap:8px;"><img src="${esc(g.thumb_url)}" alt="" width="28" height="28"/> ${esc(g.gift_title)}</td>
      <td>${esc(g.price)} xu</td>
      <td>${esc(new Date(g.created_at).toLocaleString("vi-VN"))}</td>
    </tr>`
    )
    .join("");
}

function fillConfigForm(cfg) {
  document.getElementById("cfg-pageTitle").value = cfg.pageTitle || "";
  document.getElementById("cfg-primaryColor").value = cfg.primaryColor || "#631717";
  document.getElementById("cfg-groom-name").value = cfg.groom.name || "";
  document.getElementById("cfg-bride-name").value = cfg.bride.name || "";
  document.getElementById("cfg-groom-father").value = cfg.groom.father || "";
  document.getElementById("cfg-groom-mother").value = cfg.groom.mother || "";
  document.getElementById("cfg-groom-address").value = cfg.groom.address || "";
  document.getElementById("cfg-bride-father").value = cfg.bride.father || "";
  document.getElementById("cfg-bride-mother").value = cfg.bride.mother || "";
  document.getElementById("cfg-bride-address").value = cfg.bride.address || "";

  document.getElementById("cfg-inv-time").value = cfg.invitation.time || "";
  document.getElementById("cfg-inv-date").value = cfg.invitation.date || "";
  document.getElementById("cfg-inv-day").value = cfg.invitation.dayOfWeek || "";
  document.getElementById("cfg-inv-lunar").value = cfg.invitation.lunarDate || "";
  document.getElementById("cfg-inv-venue").value = cfg.invitation.venueName || "";
  document.getElementById("cfg-inv-venueAddr").value = cfg.invitation.venueAddress || "";
  document.getElementById("cfg-inv-iso").value = cfg.invitation.countdownTargetIso || "";

  document.getElementById("cfg-cal-title").value = cfg.calendar.title || "";
  document.getElementById("cfg-cal-year").value = cfg.calendar.year || 2026;
  document.getElementById("cfg-cal-month").value = cfg.calendar.month || 12;
  document.getElementById("cfg-cal-days").value = (cfg.calendar.highlightDays || []).join(", ");

  const acc0 = cfg.qrGift?.accounts?.[0] || {};
  const acc1 = cfg.qrGift?.accounts?.[1] || {};
  document.getElementById("cfg-qr0-bankCode").value = acc0.bankCode || "";
  document.getElementById("cfg-qr0-bankName").value = acc0.bankName || "";
  document.getElementById("cfg-qr0-accNo").value = acc0.accountNo || "";
  document.getElementById("cfg-qr0-accName").value = acc0.accountName || "";

  document.getElementById("cfg-qr1-bankCode").value = acc1.bankCode || "";
  document.getElementById("cfg-qr1-bankName").value = acc1.bankName || "";
  document.getElementById("cfg-qr1-accNo").value = acc1.accountNo || "";
  document.getElementById("cfg-qr1-accName").value = acc1.accountName || "";
}

function readConfigFromForm() {
  const cfg = structuredClone(currentConfig || DEFAULT_CONFIG);
  cfg.pageTitle = document.getElementById("cfg-pageTitle").value.trim();
  cfg.primaryColor = document.getElementById("cfg-primaryColor").value;

  cfg.groom.name = document.getElementById("cfg-groom-name").value.trim();
  cfg.bride.name = document.getElementById("cfg-bride-name").value.trim();
  cfg.groom.father = document.getElementById("cfg-groom-father").value.trim();
  cfg.groom.mother = document.getElementById("cfg-groom-mother").value.trim();
  cfg.groom.address = document.getElementById("cfg-groom-address").value.trim();
  cfg.bride.father = document.getElementById("cfg-bride-father").value.trim();
  cfg.bride.mother = document.getElementById("cfg-bride-mother").value.trim();
  cfg.bride.address = document.getElementById("cfg-bride-address").value.trim();

  cfg.invitation.time = document.getElementById("cfg-inv-time").value.trim();
  cfg.invitation.date = document.getElementById("cfg-inv-date").value.trim();
  cfg.invitation.dayOfWeek = document.getElementById("cfg-inv-day").value.trim();
  cfg.invitation.lunarDate = document.getElementById("cfg-inv-lunar").value.trim();
  cfg.invitation.venueName = document.getElementById("cfg-inv-venue").value.trim();
  cfg.invitation.venueAddress = document.getElementById("cfg-inv-venueAddr").value.trim();
  cfg.invitation.countdownTargetIso = document.getElementById("cfg-inv-iso").value.trim();

  cfg.hero.partyDate = cfg.invitation.date;
  cfg.hero.ceremonyDate = cfg.invitation.date;

  cfg.calendar.title = document.getElementById("cfg-cal-title").value.trim();
  cfg.calendar.year = Number(document.getElementById("cfg-cal-year").value) || 2026;
  cfg.calendar.month = Number(document.getElementById("cfg-cal-month").value) || 12;
  cfg.calendar.highlightDays = document
    .getElementById("cfg-cal-days")
    .value.split(",")
    .map((n) => parseInt(n.trim(), 10))
    .filter((n) => !Number.isNaN(n) && n >= 1 && n <= 31);

  cfg.qrGift = cfg.qrGift || { enabled: true, accounts: [{}, {}] };
  cfg.qrGift.accounts = [
    {
      role: "Chú Rể",
      bankCode: document.getElementById("cfg-qr0-bankCode").value.trim(),
      bankName: document.getElementById("cfg-qr0-bankName").value.trim(),
      accountNo: document.getElementById("cfg-qr0-accNo").value.trim(),
      accountName: document.getElementById("cfg-qr0-accName").value.trim(),
      customQrImage: ""
    },
    {
      role: "Cô Dâu",
      bankCode: document.getElementById("cfg-qr1-bankCode").value.trim(),
      bankName: document.getElementById("cfg-qr1-bankName").value.trim(),
      accountNo: document.getElementById("cfg-qr1-accNo").value.trim(),
      accountName: document.getElementById("cfg-qr1-accName").value.trim(),
      customQrImage: ""
    }
  ];
  return cfg;
}

function renderPhotosEditor(cfg) {
  document.getElementById("cfg-audioUrl").value = cfg.audioUrl || "";
  const list = document.getElementById("photos-editor-list");
  list.innerHTML = Object.entries(PHOTO_LABELS)
    .map(([key, label]) => {
      const val = cfg.photos?.[key] || "";
      return `<div class="photo-row">
        <img id="preview-${key}" src="${esc(val)}" alt="${esc(label)}" />
        <div class="field">
          <label>${esc(label)}</label>
          <input id="photo-input-${key}" type="text" value="${esc(val)}" />
        </div>
        <label class="btn" style="margin-top:18px;">
          Tải ảnh lên
          <input type="file" accept="image/*" data-upload-key="${key}" style="display:none;" />
        </label>
      </div>`;
    })
    .join("");

  list.querySelectorAll("[data-upload-key]").forEach((fileInput) => {
    fileInput.addEventListener("change", async () => {
      const file = fileInput.files?.[0];
      if (!file) return;
      const key = fileInput.dataset.uploadKey;
      toast("Đang tải ảnh lên...");
      try {
        const url = await uploadMediaFile(file);
        document.getElementById(`photo-input-${key}`).value = url;
        document.getElementById(`preview-${key}`).src = url;
        toast("Đã tải ảnh lên thành công!");
      } catch (err) {
        toast("Lỗi tải ảnh: " + err.message);
      }
    });
  });
}

async function initAdmin() {
  const { usingSupabase } = await initBackend();
  const badge = document.getElementById("backend-badge");
  if (badge) {
    badge.textContent = usingSupabase ? "Đã kết nối Supabase" : "Chế độ Demo cục bộ";
  }

  const handleLogin = async () => {
    const input = document.getElementById("passcode-input").value.trim();
    const errEl = document.getElementById("auth-error");
    errEl.style.display = "none";
    try {
      const ok = await adminVerify(input);
      if (!ok) {
        errEl.textContent = "Mật mã không đúng.";
        errEl.style.display = "block";
        return;
      }
      passcode = input;
      document.getElementById("auth-screen").style.display = "none";
      document.getElementById("dashboard").style.display = "block";
      if (!isSupabaseActive()) {
        document.getElementById("demo-warning").style.display = "block";
      }
      await loadAllData();
    } catch (err) {
      errEl.textContent = err.message || "Không thể xác thực.";
      errEl.style.display = "block";
    }
  };

  document.getElementById("login-btn").addEventListener("click", handleLogin);
  document.getElementById("passcode-input").addEventListener("keydown", (e) => {
    if (e.key === "Enter") handleLogin();
  });

  document.querySelectorAll(".tab-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      document.querySelectorAll(".tab-btn").forEach((b) => b.classList.remove("active"));
      btn.classList.add("active");
      const target = btn.dataset.tab;
      ["rsvps", "wishes", "gifts", "customize", "photos", "security"].forEach((t) => {
        document.getElementById(`tab-${t}`).style.display = t === target ? "block" : "none";
      });
    });
  });

  document.getElementById("save-config-btn").addEventListener("click", async () => {
    try {
      const nextCfg = readConfigFromForm();
      await adminSaveConfig(passcode, nextCfg);
      currentConfig = nextCfg;
      toast("Đã lưu cấu hình thiệp cưới!");
    } catch (err) {
      toast("Lỗi lưu: " + err.message);
    }
  });

  document.getElementById("reset-config-btn").addEventListener("click", async () => {
    await adminSaveConfig(passcode, {});
    toast("Đã khôi phục mặc định!");
    await loadAllData();
  });

  document.getElementById("save-photos-btn").addEventListener("click", async () => {
    try {
      const nextCfg = structuredClone(currentConfig || DEFAULT_CONFIG);
      nextCfg.audioUrl = document.getElementById("cfg-audioUrl").value.trim();
      for (const key of Object.keys(PHOTO_LABELS)) {
        nextCfg.photos[key] = document.getElementById(`photo-input-${key}`).value.trim();
      }
      await adminSaveConfig(passcode, nextCfg);
      currentConfig = nextCfg;
      toast("Đã lưu ảnh & nhạc nền!");
    } catch (err) {
      toast("Lỗi lưu ảnh: " + err.message);
    }
  });

  document.getElementById("change-passcode-btn").addEventListener("click", async () => {
    const newCode = document.getElementById("new-passcode-input").value.trim();
    try {
      await adminChangePasscode(passcode, newCode);
      passcode = newCode;
      document.getElementById("new-passcode-input").value = "";
      toast("Đã đổi mật mã quản trị!");
    } catch (err) {
      toast(err.message);
    }
  });

  document.getElementById("export-rsvp-csv").addEventListener("click", () => {
    const rows = [["Ho va ten", "Tham du", "So nguoi", "Thoi gian"]];
    rsvps.forEach((r) => {
      rows.push([
        `"${(r.guest_name || "").replace(/"/g, '""')}"`,
        r.attending ? "Co" : "Khong",
        String(r.guest_count || 0),
        `"${new Date(r.created_at).toLocaleString("vi-VN")}"`
      ]);
    });
    const blob = new Blob(["\uFEFF" + rows.map((r) => r.join(",")).join("\n")], { type: "text/csv;charset=utf-8;" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = "rsvp-khach-moi.csv";
    a.click();
  });
}

initAdmin();
