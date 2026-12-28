(() => {
  const $ = (id) => document.getElementById(id);

  const state = {
    mainMode: "upi", // "upi" | "general"
    amountMode: "open", // "open" | "fixed" | "both"
    genType: "url", // "url" | "wifi" | "text"
    previewMode: "card", // "card" | "paper"
    zoom: 1,
    logoImg: null,
    badgeLogoImg: null,
    brandImgs: {},
  };

  const PSP_MAP = [
    { key: "gpay", label: "Google Pay", handles: ["okicici", "okaxis", "oksbi", "okhdfcbank"] },
    { key: "phonepe", label: "PhonePe", handles: ["ybl", "ibl", "axl"] },
    { key: "paytm", label: "Paytm", handles: ["paytm", "ptsbi", "pthdfc", "ptaxis", "ptyes"] },
    { key: "bhim", label: "BHIM UPI", handles: ["upi"] },
    { key: "amazon", label: "Amazon Pay", handles: ["apl", "rapl", "yapl"] },
    { key: "whatsapp", label: "WhatsApp Pay", handles: ["waicici", "wahdfcbank", "waaxis", "wasbi"] },
  ];

  const CARD_THEMES = {
    paper: { bg: "#ffffff", fg: "#111827", muted: "#4b5563", pillBg: "#f3f4f6", pillBorder: "#e5e7eb", qrBg: "#ffffff", qrFg: "#111827", border: "#e5e7eb", accent: "#f59e0b" },
    slate: { bg: "#13161b", fg: "#eef1f6", muted: "#9aa3b2", pillBg: "#1b1f26", pillBorder: "#2a303b", qrBg: "#ffffff", qrFg: "#0b0d10", border: "#2a303b", accent: "#f59e0b" },
    amber: { bg: "#fffbeb", fg: "#111827", muted: "#4b5563", pillBg: "#fef3c7", pillBorder: "#f59e0b", qrBg: "#ffffff", qrFg: "#111827", border: "#f59e0b", accent: "#f59e0b" },
    cobalt: { bg: "#0f172a", fg: "#f1f5f9", muted: "#94a3b8", pillBg: "#1e293b", pillBorder: "#334155", qrBg: "#ffffff", qrFg: "#0f172a", border: "#1e293b", accent: "#38bdf8" },
    mint: { bg: "#ecfdf5", fg: "#064e3b", muted: "#047857", pillBg: "#d1fae5", pillBorder: "#34d399", qrBg: "#ffffff", qrFg: "#064e3b", border: "#6ee7b7", accent: "#10b981" },
    terracotta: { bg: "#faf5f0", fg: "#1c1917", muted: "#57534e", pillBg: "#ffedd5", pillBorder: "#fdba74", qrBg: "#ffffff", qrFg: "#1c1917", border: "#e7e5e4", accent: "#ea580c" },
    indigo: { bg: "#1e1b4b", fg: "#f5f3ff", muted: "#c4b5fd", pillBg: "#312e81", pillBorder: "#4338ca", qrBg: "#ffffff", qrFg: "#1e1b4b", border: "#3730a3", accent: "#a78bfa" },
    mono: { bg: "#09090b", fg: "#fafafa", muted: "#a1a1aa", pillBg: "#18181b", pillBorder: "#27272a", qrBg: "#ffffff", qrFg: "#09090b", border: "#27272a", accent: "#ffffff" },
  };

  const PROFILES_KEY = "onlyupi_profiles_v1";
  const THEME_KEY = "onlyupi_theme_v1";

  function preloadBrandSvgs() {
    ["gpay", "phonepe", "paytm", "bhim", "amazon", "whatsapp", "upi"].forEach((key) => {
      const img = new Image();
      img.onload = () => {
        state.brandImgs[key] = img;
        renderPreview();
      };
      img.src = `assets/brands/${key}.png`;
    });
  }

  function hexToRgb(hex) {
    const clean = (hex || "#000000").replace("#", "");
    const num = parseInt(clean.length === 3 ? clean.split("").map((c) => c + c).join("") : clean, 16);
    return [(num >> 16) & 255, (num >> 8) & 255, num & 255];
  }

  function contrastRatio(hex1, hex2) {
    const lum = (hex) => {
      const rgb = hexToRgb(hex).map((v) => {
        const s = v / 255;
        return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
      });
      return 0.2126 * rgb[0] + 0.7152 * rgb[1] + 0.0722 * rgb[2];
    };
    const l1 = lum(hex1);
    const l2 = lum(hex2);
    return (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05);
  }

  function getActiveHandle() {
    const sel = $("upiHandle").value;
    if (sel === "custom") {
      return ($("upiCustomHandle").value || "upi").replace(/^@+/, "").trim() || "upi";
    }
    return sel;
  }

  function getFullUpiId() {
    const rawPrefix = ($("upiPrefix").value || "name").trim();
    const cleanPrefix = rawPrefix.split("@")[0] || "name";
    return `${cleanPrefix}@${getActiveHandle()}`;
  }

  function setUpiIdParts(fullVpa) {
    const parts = (fullVpa || "").trim().split("@");
    $("upiPrefix").value = parts[0] || "";
    if (parts[1]) {
      const handle = parts[1].toLowerCase();
      const hasOpt = Array.from($("upiHandle").options).some((o) => o.value === handle);
      if (hasOpt) {
        $("upiHandle").value = handle;
        $("customHandleWrap").hidden = true;
      } else {
        $("upiHandle").value = "custom";
        $("upiCustomHandle").value = handle;
        $("customHandleWrap").hidden = false;
      }
    }
  }

  function detectPsp(vpa) {
    const parts = (vpa || "").trim().toLowerCase().split("@");
    if (parts.length !== 2 || !parts[1]) return { key: "upi", label: "Any UPI" };
    const handle = parts[1];
    for (const p of PSP_MAP) {
      if (p.handles.includes(handle)) return p;
    }
    return { key: "bank", label: `${handle.toUpperCase()} Bank` };
  }

  function getActivePsp() {
    const override = $("pspOverride").value;
    if (override === "none") return null;
    if (override === "custom") {
      return { key: "custom", label: $("customBadgeName").value.trim() };
    }
    if (override === "auto") return detectPsp(getFullUpiId());
    const found = PSP_MAP.find((p) => p.key === override);
    if (found) return found;
    return { key: "bank", label: "Bank UPI" };
  }

  function buildUpiUri(includeAmount) {
    const pa = getFullUpiId();
    const pn = $("payeeName").value.trim();
    const params = new URLSearchParams();
    params.set("pa", pa);
    if (pn) params.set("pn", pn);
    if (includeAmount) {
      const rawAmt = parseFloat($("upiAmount").value);
      if (!Number.isNaN(rawAmt) && rawAmt > 0) {
        params.set("am", rawAmt.toFixed(2).replace(/\.00$/, ""));
      }
      const tn = $("upiNote").value.trim();
      if (tn) params.set("tn", tn);
    }
    params.set("cu", "INR");
    return `upi://pay?${params.toString()}`;
  }

  function buildGeneralPayload() {
    if (state.genType === "url") {
      return ($("genUrlInput").value || "https://example.com").trim();
    }
    if (state.genType === "wifi") {
      const ssid = ($("wifiSsid").value || "MyHomeWiFi").replace(/([\\;,:"])/g, "\\$1");
      const pass = ($("wifiPass").value || "").replace(/([\\;,:"])/g, "\\$1");
      const sec = $("wifiSec").value;
      return `WIFI:T:${sec};S:${ssid};P:${sec === "nopass" ? "" : pass};;`;
    }
    return ($("genTextInput").value || "OnlyUPI Offline QR").trim();
  }

  function makeQrMatrix(text, hasCenterLogo) {
    const ecl = hasCenterLogo ? "H" : "M";
    const qr = qrcode(0, ecl);
    qr.addData(text);
    qr.make();
    return qr;
  }

  function getCardColors() {
    const tpl = $("cardTemplate").value;
    const accent = $("accentColor").value;
    if (tpl === "custom") {
      const bg = $("customCardBg").value;
      const fg = $("customCardFg").value;
      const qrBg = $("customQrBg").value;
      const qrFg = $("customQrFg").value;
      const isDark = contrastRatio(bg, "#ffffff") > contrastRatio(bg, "#000000");
      return {
        bg,
        fg,
        muted: isDark ? "#a1a1aa" : "#4b5563",
        pillBg: isDark ? "rgba(255,255,255,0.08)" : "rgba(0,0,0,0.05)",
        pillBorder: isDark ? "rgba(255,255,255,0.18)" : "rgba(0,0,0,0.14)",
        qrBg,
        qrFg,
        border: accent,
        accent,
      };
    }
    const preset = CARD_THEMES[tpl] || CARD_THEMES.paper;
    return { ...preset, accent: accent || preset.accent || "#f59e0b" };
  }

  function drawRoundedRect(ctx, x, y, w, h, r) {
    const radius = Math.min(r, w / 2, h / 2);
    ctx.beginPath();
    ctx.moveTo(x + radius, y);
    ctx.lineTo(x + w - radius, y);
    ctx.quadraticCurveTo(x + w, y, x + w, y + radius);
    ctx.lineTo(x + w, y + h - radius);
    ctx.quadraticCurveTo(x + w, y + h, x + w - radius, y + h);
    ctx.lineTo(x + radius, y + h);
    ctx.quadraticCurveTo(x, y + h, x, y + h - radius);
    ctx.lineTo(x, y + radius);
    ctx.quadraticCurveTo(x, y, x + radius, y);
    ctx.closePath();
  }

  function drawImageContain(ctx, img, x, y, w, h) {
    if (!img || !img.naturalWidth) return;
    const scale = Math.min(w / img.naturalWidth, h / img.naturalHeight);
    const dw = img.naturalWidth * scale;
    const dh = img.naturalHeight * scale;
    ctx.drawImage(img, x + (w - dw) / 2, y + (h - dh) / 2, dw, dh);
  }

  function drawBrandTile(ctx, key, cx, cy, targetH, forcePill) {
    ctx.save();
    const isCustomImg = key === "custom" && state.badgeLogoImg;
    const svgKey = key === "bank" || key === "any" || key === "custom" ? "upi" : key;
    const img = isCustomImg ? state.badgeLogoImg : state.brandImgs[svgKey];
    const aspect = img && img.naturalWidth ? img.naturalWidth / img.naturalHeight : 1;
    const padY = targetH * 0.16;
    const innerH = targetH - padY * 2;
    const innerW = innerH * aspect;
    const padX = Math.max(targetH * 0.22, innerH * 0.22);
    const tileW = Math.max(targetH * 1.15, innerW + padX * 2);
    const x = cx - tileW / 2;
    const y = cy - targetH / 2;

    if (forcePill) {
      ctx.fillStyle = "#ffffff";
      drawRoundedRect(ctx, x, y, tileW, targetH, Math.min(targetH / 2, 12));
      ctx.fill();
      ctx.lineWidth = 1.5;
      ctx.strokeStyle = "#e5e7eb";
      ctx.stroke();
    }

    if (img) {
      drawImageContain(ctx, img, x + padX, y + padY, tileW - padX * 2, innerH);
    } else {
      ctx.fillStyle = "#111827";
      ctx.font = `700 ${Math.round(targetH * 0.44)}px Inter, sans-serif`;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText("UPI", cx, cy + 1);
    }
    ctx.restore();
    return tileW;
  }

  function isFinderModule(r, c, count) {
    return (
      (r < 7 && c < 7) ||
      (r < 7 && c >= count - 7) ||
      (r >= count - 7 && c < 7)
    );
  }

  function drawQrOnCanvas(ctx, qr, x, y, size, colors, style, centerImg) {
    const count = qr.getModuleCount();
    const quiet = 2;
    const total = count + quiet * 2;
    const cell = size / total;

    ctx.fillStyle = colors.qrBg;
    drawRoundedRect(ctx, x, y, size, size, 18);
    ctx.fill();

    ctx.fillStyle = colors.qrFg;
    const logoZone = centerImg ? count * 0.22 : 0;
    const mid = count / 2;

    for (let r = 0; r < count; r++) {
      for (let c = 0; c < count; c++) {
        if (!qr.isDark(r, c)) continue;
        if (centerImg && Math.abs(r + 0.5 - mid) < logoZone / 2 && Math.abs(c + 0.5 - mid) < logoZone / 2) {
          continue;
        }
        const mx = x + (c + quiet) * cell;
        const my = y + (r + quiet) * cell;
        const finder = isFinderModule(r, c, count);

        if (style === "square" || (finder && style === "dots") || (finder && style === "diamond")) {
          if (style === "square") {
            ctx.fillRect(mx, my, Math.ceil(cell), Math.ceil(cell));
          } else {
            drawRoundedRect(ctx, mx + cell * 0.04, my + cell * 0.04, cell * 0.92, cell * 0.92, cell * 0.22);
            ctx.fill();
          }
        } else if (style === "rounded") {
          drawRoundedRect(ctx, mx + cell * 0.06, my + cell * 0.06, cell * 0.88, cell * 0.88, cell * 0.3);
          ctx.fill();
        } else if (style === "dots") {
          ctx.beginPath();
          ctx.arc(mx + cell / 2, my + cell / 2, cell * 0.42, 0, Math.PI * 2);
          ctx.fill();
        } else if (style === "diamond") {
          const cx = mx + cell / 2;
          const cy = my + cell / 2;
          const d = cell * 0.48;
          ctx.beginPath();
          ctx.moveTo(cx, cy - d);
          ctx.lineTo(cx + d, cy);
          ctx.lineTo(cx, cy + d);
          ctx.lineTo(cx - d, cy);
          ctx.closePath();
          ctx.fill();
        } else if (style === "classy") {
          const right = c + 1 < count && qr.isDark(r, c + 1);
          const down = r + 1 < count && qr.isDark(r + 1, c);
          drawRoundedRect(ctx, mx + cell * 0.05, my + cell * 0.05, cell * 0.9, cell * 0.9, cell * 0.36);
          ctx.fill();
          if (right) ctx.fillRect(mx + cell * 0.5, my + cell * 0.08, cell * 0.6, cell * 0.84);
          if (down) ctx.fillRect(mx + cell * 0.08, my + cell * 0.5, cell * 0.84, cell * 0.6);
        }
      }
    }

    if (centerImg) {
      const lSize = size * 0.2;
      const lx = x + (size - lSize) / 2;
      const ly = y + (size - lSize) / 2;
      ctx.fillStyle = "#ffffff";
      drawRoundedRect(ctx, lx - 6, ly - 6, lSize + 12, lSize + 12, 12);
      ctx.fill();
      ctx.save();
      drawRoundedRect(ctx, lx, ly, lSize, lSize, 8);
      ctx.clip();
      drawImageContain(ctx, centerImg, lx, ly, lSize, lSize);
      ctx.restore();
    }
  }

  function renderSingleCard(ctx, ox, oy, cw, ch, opts) {
    const { payload, title, subtitle, psp, amountText, noteText, footerText, colors } = opts;
    const placement = $("logoPlacement").value;
    const customCenter = Boolean(state.logoImg && (placement === "center" || placement === "both"));
    const badgeCenter = Boolean($("badgeInQrCenter").checked && psp);
    const svgKey = psp ? (psp.key === "bank" || psp.key === "any" || psp.key === "custom" ? "upi" : psp.key) : null;
    const badgeImg = psp && psp.key === "custom" && state.badgeLogoImg ? state.badgeLogoImg : svgKey ? state.brandImgs[svgKey] : null;
    const centerImg = customCenter ? state.logoImg : badgeCenter ? badgeImg : null;
    const hasCenterLogo = Boolean(centerImg);
    const hasHeaderLogo = Boolean(state.logoImg && (placement === "header" || placement === "both"));
    const showBadgeName = Boolean(psp && psp.key === "custom" && psp.label);

    ctx.save();
    ctx.translate(ox, oy);
    ctx.textAlign = "center";

    ctx.fillStyle = colors.bg;
    drawRoundedRect(ctx, 0, 0, cw, ch, 26);
    ctx.fill();
    ctx.lineWidth = 3;
    ctx.strokeStyle = colors.border;
    ctx.stroke();

    ctx.fillStyle = colors.accent;
    drawRoundedRect(ctx, 28, 22, cw - 56, 8, 4);
    ctx.fill();

    let cursorY = 52;

    if (hasHeaderLogo) {
      const hLogo = 62;
      ctx.save();
      drawRoundedRect(ctx, (cw - hLogo) / 2, cursorY, hLogo, hLogo, 14);
      ctx.clip();
      ctx.drawImage(state.logoImg, (cw - hLogo) / 2, cursorY, hLogo, hLogo);
      ctx.restore();
      cursorY += hLogo + 14;
    }

    if (title) {
      ctx.fillStyle = colors.fg;
      ctx.font = "700 32px Inter, sans-serif";
      ctx.textAlign = "center";
      ctx.fillText(title, cw / 2, cursorY + 26, cw - 60);
      cursorY += 40;
    }

    if (subtitle) {
      ctx.fillStyle = colors.muted;
      ctx.font = "500 18px Inter, sans-serif";
      ctx.fillText(subtitle, cw / 2, cursorY + 14, cw - 60);
      cursorY += 26;
    }

    if (psp) {
      if (showBadgeName && psp.label) {
        ctx.font = "700 16px Inter, sans-serif";
        const tw = ctx.measureText(psp.label).width;
        const iconH = 30;
        const svgKey = psp.key === "bank" || psp.key === "any" || psp.key === "custom" ? "upi" : psp.key;
        const bImg = psp.key === "custom" && state.badgeLogoImg ? state.badgeLogoImg : state.brandImgs[svgKey];
        const aspect = bImg && bImg.naturalWidth ? bImg.naturalWidth / bImg.naturalHeight : 1;
        const iconW = Math.round(iconH * aspect * 0.68 + 18);
        const pillW = tw + iconW + 26;
        const pillH = 42;
        const pillX = (cw - pillW) / 2;
        const pillY = cursorY + 6;
        ctx.fillStyle = colors.pillBg;
        drawRoundedRect(ctx, pillX, pillY, pillW, pillH, 21);
        ctx.fill();
        ctx.lineWidth = 1.5;
        ctx.strokeStyle = colors.pillBorder;
        ctx.stroke();
        drawBrandTile(ctx, psp.key, pillX + 12 + iconW / 2, pillY + pillH / 2, iconH, true);
        ctx.fillStyle = colors.fg;
        ctx.textAlign = "left";
        ctx.textBaseline = "middle";
        ctx.fillText(psp.label, pillX + 18 + iconW, pillY + pillH / 2 + 1);
        ctx.textBaseline = "alphabetic";
        ctx.textAlign = "center";
        cursorY += 56;
      } else {
        drawBrandTile(ctx, psp.key, cw / 2, cursorY + 26, 46, true);
        cursorY += 56;
      }
    }

    if (amountText) {
      ctx.fillStyle = colors.fg;
      ctx.font = "800 34px Inter, sans-serif";
      ctx.fillText(amountText, cw / 2, cursorY + 28, cw - 60);
      cursorY += 38;
      if (noteText) {
        ctx.fillStyle = colors.muted;
        ctx.font = "500 16px Inter, sans-serif";
        ctx.fillText(noteText, cw / 2, cursorY + 10, cw - 60);
        cursorY += 22;
      }
    }

    const bottomReserve = footerText ? 86 : 34;
    const availH = ch - cursorY - bottomReserve;
    const qrSize = Math.min(cw - 84, availH);
    const extraY = Math.max(0, Math.round((availH - qrSize) / 2));
    const qrX = (cw - qrSize) / 2;
    const qrY = cursorY + 8 + extraY;
    const qr = makeQrMatrix(payload, hasCenterLogo);
    drawQrOnCanvas(ctx, qr, qrX, qrY, qrSize, colors, $("qrStyle").value, centerImg);

    const bottomY = qrY + qrSize + 36;
    if (footerText) {
      ctx.fillStyle = colors.fg;
      ctx.font = "600 18px ui-monospace, monospace";
      ctx.textAlign = "center";
      ctx.fillText(footerText, cw / 2, bottomY, cw - 50);
    }

    ctx.restore();
    return qr.getModuleCount();
  }

  function buildCardCanvas() {
    const offscreen = document.createElement("canvas");
    const ctx = offscreen.getContext("2d");
    const colors = getCardColors();
    const isDual = state.mainMode === "upi" && state.amountMode === "both";

    const cw = 640;
    const ch = 840;
    offscreen.width = isDual ? cw * 2 + 32 : cw;
    offscreen.height = ch;

    let primaryPayload = "";
    let moduleCount = 25;

    if (state.mainMode === "upi") {
      const fullVpa = getFullUpiId();
      $("detectedPspPill").textContent = detectPsp(fullVpa).label;
      const psp = getActivePsp();
      const payee = $("payeeName").value.trim();
      const subtitle = $("cardSubtitle").value.trim();
      const showId = $("showUpiIdText").checked ? fullVpa : "";
      const amtVal = parseFloat($("upiAmount").value);
      const amtStr = !Number.isNaN(amtVal) && amtVal > 0 ? `₹${amtVal.toLocaleString("en-IN")}` : "";
      const note = $("upiNote").value.trim();

      if (state.amountMode === "open") {
        primaryPayload = buildUpiUri(false);
        moduleCount = renderSingleCard(ctx, 0, 0, cw, ch, {
          payload: primaryPayload,
          title: payee,
          subtitle,
          psp,
          footerText: showId,
          colors,
        });
      } else if (state.amountMode === "fixed") {
        primaryPayload = buildUpiUri(true);
        moduleCount = renderSingleCard(ctx, 0, 0, cw, ch, {
          payload: primaryPayload,
          title: payee,
          subtitle,
          psp,
          amountText: amtStr || "₹0",
          noteText: note,
          footerText: showId,
          colors,
        });
      } else {
        const openUri = buildUpiUri(false);
        const fixedUri = buildUpiUri(true);
        primaryPayload = `${openUri}  |  ${fixedUri}`;
        renderSingleCard(ctx, 0, 0, cw, ch, {
          payload: openUri,
          title: payee,
          subtitle: subtitle || "Open Amount",
          psp,
          footerText: showId,
          colors,
        });
        moduleCount = renderSingleCard(ctx, cw + 32, 0, cw, ch, {
          payload: fixedUri,
          title: payee,
          subtitle: "Fixed Amount",
          psp,
          amountText: amtStr || "₹0",
          noteText: note,
          footerText: showId,
          colors,
        });
      }
      $("payloadNote").textContent = "Static UPI QRs never expire";
    } else {
      primaryPayload = buildGeneralPayload();
      let title = "Scan QR";
      let subtitle = "";
      let footerText = "";
      if (state.genType === "url") {
        title = ($("genTitleInput").value || "Visit Website").trim();
        footerText = primaryPayload;
      } else if (state.genType === "wifi") {
        title = "Scan to Join Wi-Fi";
        subtitle = `Network: ${$("wifiSsid").value || "MyHomeWiFi"}`;
        if ($("showWifiPass").checked && $("wifiSec").value !== "nopass") {
          footerText = `Pass: ${$("wifiPass").value || ""}`;
        }
      } else {
        title = "Scan Note";
      }
      moduleCount = renderSingleCard(ctx, 0, 0, cw, ch, {
        payload: primaryPayload,
        title,
        subtitle,
        psp: null,
        footerText,
        colors,
      });
      $("payloadNote").textContent = "100% offline local QR";
    }

    return { cardCanvas: offscreen, primaryPayload, moduleCount, colors };
  }

  function getLayoutPlacement(layout, cardW, cardH) {
    const isA5 = layout === "single-a5";
    const mmW = isA5 ? 148 : 210;
    const mmH = isA5 ? 210 : 297;
    const scale = 5;
    const sheetW = mmW * scale;
    const sheetH = mmH * scale;
    const ratio = cardW / cardH;
    const items = [];

    if (layout === "single-a5" || layout === "single-a4") {
      const margin = 12 * scale;
      let w = sheetW - margin * 2;
      let h = w / ratio;
      if (h > sheetH - margin * 2) {
        h = sheetH - margin * 2;
        w = h * ratio;
      }
      items.push({ x: (sheetW - w) / 2, y: (sheetH - h) / 2, w, h });
    } else if (layout === "multi-2up") {
      const maxW = 140 * scale;
      const maxH = 126 * scale;
      let w = maxW;
      let h = w / ratio;
      if (h > maxH) {
        h = maxH;
        w = h * ratio;
      }
      const x = (sheetW - w) / 2;
      items.push({ x, y: (sheetH / 2 - h) / 2, w, h });
      items.push({ x, y: sheetH / 2 + (sheetH / 2 - h) / 2, w, h });
    } else {
      const cellW = sheetW / 2;
      const cellH = sheetH / 2;
      const pad = 12 * scale;
      let w = cellW - pad * 2;
      let h = w / ratio;
      if (h > cellH - pad * 2) {
        h = cellH - pad * 2;
        w = h * ratio;
      }
      [
        [0, 0],
        [1, 0],
        [0, 1],
        [1, 1],
      ].forEach(([col, row]) => {
        items.push({
          x: col * cellW + (cellW - w) / 2,
          y: row * cellH + (cellH - h) / 2,
          w,
          h,
        });
      });
    }

    return { sheetW, sheetH, mmW, mmH, scale, items };
  }

  function drawCropMarks(ctx, x, y, w, h) {
    const len = 14;
    const gap = 4;
    ctx.save();
    ctx.strokeStyle = "#9ca3af";
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(x - gap - len, y);
    ctx.lineTo(x - gap, y);
    ctx.moveTo(x, y - gap - len);
    ctx.lineTo(x, y - gap);
    ctx.moveTo(x + w + gap, y);
    ctx.lineTo(x + w + gap + len, y);
    ctx.moveTo(x + w, y - gap - len);
    ctx.lineTo(x + w, y - gap);
    ctx.moveTo(x - gap - len, y + h);
    ctx.lineTo(x - gap, y + h);
    ctx.moveTo(x, y + h + gap);
    ctx.lineTo(x, y + h + gap + len);
    ctx.moveTo(x + w + gap, y + h);
    ctx.lineTo(x + w + gap + len, y + h);
    ctx.moveTo(x + w, y + h + gap);
    ctx.lineTo(x + w, y + h + gap + len);
    ctx.stroke();
    ctx.restore();
  }

  function renderPreview() {
    const { cardCanvas, primaryPayload, moduleCount, colors } = buildCardCanvas();
    const preview = $("previewCanvas");
    const ctx = preview.getContext("2d");

    if (state.previewMode === "card") {
      preview.width = cardCanvas.width;
      preview.height = cardCanvas.height;
      ctx.clearRect(0, 0, preview.width, preview.height);
      ctx.drawImage(cardCanvas, 0, 0);
    } else {
      const layout = $("exportLayout").value;
      const { sheetW, sheetH, mmW, mmH, items } = getLayoutPlacement(layout, cardCanvas.width, cardCanvas.height);
      preview.width = sheetW;
      preview.height = sheetH;

      ctx.fillStyle = "#ffffff";
      ctx.fillRect(0, 0, sheetW, sheetH);

      if (layout === "multi-2up" || layout === "multi-4up") {
        ctx.save();
        ctx.setLineDash([8, 8]);
        ctx.strokeStyle = "#d1d5db";
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(0, sheetH / 2);
        ctx.lineTo(sheetW, sheetH / 2);
        if (layout === "multi-4up") {
          ctx.moveTo(sheetW / 2, 0);
          ctx.lineTo(sheetW / 2, sheetH);
        }
        ctx.stroke();
        ctx.restore();
      }

      items.forEach(({ x, y, w, h }) => {
        ctx.drawImage(cardCanvas, x, y, w, h);
        if (layout === "multi-2up" || layout === "multi-4up") {
          drawCropMarks(ctx, x, y, w, h);
        }
      });

      ctx.fillStyle = "#9ca3af";
      ctx.font = "600 18px Inter, sans-serif";
      ctx.textAlign = "right";
      ctx.fillText(`${mmW}×${mmH}mm Print Preview`, sheetW - 22, sheetH - 18);
    }

    $("payloadText").textContent = primaryPayload;
    const statusPill = $("scanStatusPill");
    const qrContrast = contrastRatio(colors.qrBg, colors.qrFg);
    const cardCtx = cardCanvas.getContext("2d");
    const scanData = cardCtx.getImageData(0, 0, Math.min(640, cardCanvas.width), cardCanvas.height);
    const verified = Boolean(jsQR(scanData.data, scanData.width, scanData.height));

    if (qrContrast < 4.5) {
      statusPill.textContent = "Low QR Contrast · Check Ink";
      statusPill.classList.add("warn");
    } else if (verified) {
      statusPill.textContent = moduleCount > 45 ? "Verified Scannable · Print A5+" : "Verified Scannable";
      statusPill.classList.remove("warn");
    } else if (moduleCount > 45) {
      statusPill.textContent = "Dense QR · Print A5+";
      statusPill.classList.add("warn");
    } else {
      statusPill.textContent = "Ready · High Contrast";
      statusPill.classList.remove("warn");
    }
  }

  function exportSvg() {
    const payload = state.mainMode === "upi" ? buildUpiUri(state.amountMode !== "open") : buildGeneralPayload();
    const hasCenterLogo = Boolean(state.logoImg && ($("logoPlacement").value === "center" || $("logoPlacement").value === "both"));
    const qr = makeQrMatrix(payload, hasCenterLogo);
    const count = qr.getModuleCount();
    const quiet = 2;
    const total = count + quiet * 2;
    const colors = getCardColors();
    const style = $("qrStyle").value;
    let shapes = `<rect width="${total}" height="${total}" fill="${colors.qrBg}"/>`;

    for (let r = 0; r < count; r++) {
      for (let c = 0; c < count; c++) {
        if (!qr.isDark(r, c)) continue;
        const x = c + quiet;
        const y = r + quiet;
        const finder = isFinderModule(r, c, count);
        if (style === "dots" && !finder) {
          shapes += `<circle cx="${x + 0.5}" cy="${y + 0.5}" r="0.42" fill="${colors.qrFg}"/>`;
        } else if (style === "diamond" && !finder) {
          shapes += `<polygon points="${x + 0.5},${y + 0.04} ${x + 0.96},${y + 0.5} ${x + 0.5},${y + 0.96} ${x + 0.04},${y + 0.5}" fill="${colors.qrFg}"/>`;
        } else if (style === "rounded" || style === "classy" || finder) {
          shapes += `<rect x="${x + 0.05}" y="${y + 0.05}" width="0.9" height="0.9" rx="0.28" fill="${colors.qrFg}"/>`;
        } else {
          shapes += `<rect x="${x}" y="${y}" width="1" height="1" fill="${colors.qrFg}"/>`;
        }
      }
    }

    const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${total} ${total}">${shapes}</svg>`;
    const blob = new Blob([svg], { type: "image/svg+xml" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "onlyupi-qr.svg";
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  function exportPng() {
    const a = document.createElement("a");
    a.href = $("previewCanvas").toDataURL("image/png");
    a.download = state.previewMode === "paper" ? `onlyupi-${$("exportLayout").value}.png` : "onlyupi-card.png";
    a.click();
  }

  function exportPdf() {
    const { jsPDF } = window.jspdf;
    const layout = $("exportLayout").value;
    const { cardCanvas } = buildCardCanvas();
    const imgData = cardCanvas.toDataURL("image/png");
    const { scale, items } = getLayoutPlacement(layout, cardCanvas.width, cardCanvas.height);
    const isA5 = layout === "single-a5";
    const doc = new jsPDF({ orientation: "portrait", unit: "mm", format: isA5 ? "a5" : "a4" });

    items.forEach(({ x, y, w, h }) => {
      const mx = x / scale;
      const my = y / scale;
      const mw = w / scale;
      const mh = h / scale;
      doc.addImage(imgData, "PNG", mx, my, mw, mh);
      if (layout === "multi-2up" || layout === "multi-4up") {
        doc.setDrawColor(160);
        doc.setLineWidth(0.2);
        const l = 3;
        const g = 1;
        doc.line(mx - g - l, my, mx - g, my);
        doc.line(mx, my - g - l, mx, my - g);
        doc.line(mx + mw + g, my, mx + mw + g + l, my);
        doc.line(mx + mw, my - g - l, mx + mw, my - g);
        doc.line(mx - g - l, my + mh, mx - g, my + mh);
        doc.line(mx, my + mh + g, mx, my + mh + g + l);
        doc.line(mx + mw + g, my + mh, mx + mw + g + l, my + mh);
        doc.line(mx + mw, my + mh + g, mx + mw, my + mh + g + l);
      }
    });

    doc.save(`onlyupi-${layout}.pdf`);
  }

  function handleImageFile(file, forceMode) {
    if (!file || !file.type.startsWith("image/")) return;
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        if (forceMode === "logo") {
          state.logoImg = img;
          $("clearLogoBtn").hidden = false;
          renderPreview();
          return;
        }
        if (forceMode === "badgeLogo") {
          state.badgeLogoImg = img;
          $("clearBadgeLogoBtn").hidden = false;
          $("pspOverride").value = "custom";
          $("customBadgeFields").hidden = false;
          renderPreview();
          return;
        }
        const c = document.createElement("canvas");
        c.width = img.width;
        c.height = img.height;
        const cctx = c.getContext("2d");
        cctx.drawImage(img, 0, 0);
        const imgData = cctx.getImageData(0, 0, c.width, c.height);
        const decoded = jsQR(imgData.data, c.width, c.height);
        if (decoded && decoded.data) {
          if (decoded.data.startsWith("upi://pay")) {
            let url = null;
            try {
              url = new URL(decoded.data);
            } catch {
              url = null;
            }
            if (url) {
              if (url.searchParams.get("pa")) setUpiIdParts(url.searchParams.get("pa"));
              if (url.searchParams.get("pn")) $("payeeName").value = url.searchParams.get("pn");
              if (url.searchParams.get("am")) {
                $("upiAmount").value = url.searchParams.get("am");
                setAmountMode("fixed");
              }
              if (url.searchParams.get("tn")) $("upiNote").value = url.searchParams.get("tn");
              setMainMode("upi");
            } else {
              setMainMode("general");
              $("genTextInput").value = decoded.data;
            }
          } else {
            setMainMode("general");
            $("genTextInput").value = decoded.data;
          }
          renderPreview();
        } else {
          state.logoImg = img;
          $("clearLogoBtn").hidden = false;
          renderPreview();
        }
      };
      img.src = reader.result;
    };
    reader.readAsDataURL(file);
  }

  function setMainMode(mode) {
    state.mainMode = mode;
    $("tabUpi").classList.toggle("active", mode === "upi");
    $("tabGeneral").classList.toggle("active", mode === "general");
    $("tabUpi").setAttribute("aria-selected", String(mode === "upi"));
    $("tabGeneral").setAttribute("aria-selected", String(mode === "general"));
    $("upiPanel").hidden = mode !== "upi";
    $("generalPanel").hidden = mode !== "general";
    renderPreview();
  }

  function setAmountMode(mode) {
    state.amountMode = mode;
    document.querySelectorAll("[data-amount-mode]").forEach((b) => {
      b.classList.toggle("active", b.dataset.amountMode === mode);
    });

    const isOpen = mode === "open";
    const details = $("amountDetails");
    const controls = details.querySelectorAll("input, button");
    controls.forEach((el) => {
      el.disabled = isOpen;
    });

    if (isOpen) {
      details.classList.add("is-disabled");
      details.open = false;
      $("amountSummary").textContent = "Amount & Note (Disabled in Open QR)";
    } else {
      details.classList.remove("is-disabled");
      details.open = true;
      $("amountSummary").textContent = "Amount & Note";
    }
    renderPreview();
  }

  function setPreviewMode(mode) {
    state.previewMode = mode;
    $("viewCardBtn").classList.toggle("active", mode === "card");
    $("viewPaperBtn").classList.toggle("active", mode === "paper");
    $("togglePaperBtn").classList.toggle("active", mode === "paper");
    $("togglePaperBtn").textContent = mode === "paper" ? "Card View" : "Paper Preview";
    renderPreview();
  }

  function readProfiles() {
    try {
      const parsed = JSON.parse(localStorage.getItem(PROFILES_KEY) || "[]");
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  }

  function loadProfiles() {
    const sel = $("profileSelect");
    const list = readProfiles();
    sel.innerHTML = `<option value="">Saved Profiles</option>`;
    list.forEach((p, idx) => {
      const opt = document.createElement("option");
      opt.value = String(idx);
      opt.textContent = `${p.name || p.pa}`;
      sel.appendChild(opt);
    });
    $("deleteProfileBtn").hidden = true;
  }

  function initNumericInputs() {
    document.querySelectorAll('input[data-numeric="decimal"]').forEach((inp) => {
      let focusedOnce = false;
      inp.addEventListener("focus", () => {
        if (!focusedOnce) {
          inp.select();
          focusedOnce = true;
        }
      });
      inp.addEventListener("blur", () => {
        focusedOnce = false;
      });
      inp.addEventListener("keydown", (e) => {
        if (["Backspace", "Delete", "ArrowLeft", "ArrowRight", "Tab", "Home", "End"].includes(e.key)) return;
        if (e.ctrlKey || e.metaKey) return;
        if (e.key === "." && !inp.value.includes(".")) return;
        if (!/^[0-9]$/.test(e.key)) e.preventDefault();
      });
      inp.addEventListener("paste", (e) => {
        const txt = (e.clipboardData || window.clipboardData).getData("text");
        if (!/^\d*\.?\d*$/.test(txt)) e.preventDefault();
      });
    });

    document.querySelectorAll(".step-up, .step-down").forEach((btn) => {
      btn.addEventListener("click", () => {
        if (btn.disabled) return;
        const inp = $(btn.dataset.target);
        const cur = parseFloat(inp.value) || 0;
        const next = Math.max(0, cur + (btn.classList.contains("step-up") ? 50 : -50));
        inp.value = String(next);
        renderPreview();
      });
    });
  }

  function bindEvents() {
    const savedTheme = localStorage.getItem(THEME_KEY) || "dark";
    document.documentElement.setAttribute("data-theme", savedTheme);
    $("themeToggle").addEventListener("click", () => {
      const next = document.documentElement.getAttribute("data-theme") === "dark" ? "light" : "dark";
      document.documentElement.setAttribute("data-theme", next);
      localStorage.setItem(THEME_KEY, next);
    });

    document.querySelectorAll("[data-main-mode]").forEach((btn) => {
      btn.addEventListener("click", () => setMainMode(btn.dataset.mainMode));
    });

    document.querySelectorAll("[data-amount-mode]").forEach((btn) => {
      btn.addEventListener("click", () => setAmountMode(btn.dataset.amountMode));
    });

    $("amountSummary").addEventListener("click", (e) => {
      if (state.amountMode === "open") e.preventDefault();
    });

    $("upiPrefix").addEventListener("input", () => {
      const val = $("upiPrefix").value;
      if (val.includes("@")) setUpiIdParts(val);
      renderPreview();
    });

    $("upiHandle").addEventListener("change", () => {
      $("customHandleWrap").hidden = $("upiHandle").value !== "custom";
      const curOverride = $("pspOverride").value;
      if (curOverride !== "custom" && curOverride !== "none") {
        $("pspOverride").value = "auto";
      }
      renderPreview();
    });

    $("upiCustomHandle").addEventListener("input", renderPreview);

    $("pspOverride").addEventListener("change", () => {
      const isCustom = $("pspOverride").value === "custom";
      $("customBadgeFields").hidden = !isCustom;
      if (isCustom) $("taglineCollapse").open = true;
      renderPreview();
    });

    $("cardTemplate").addEventListener("change", () => {
      const isCustom = $("cardTemplate").value === "custom";
      $("customSchemeFields").hidden = !isCustom;
      if (isCustom) $("styleDetails").open = true;
      else if (CARD_THEMES[$("cardTemplate").value]?.accent) {
        const presetAccent = CARD_THEMES[$("cardTemplate").value].accent;
        $("accentColor").value = presetAccent;
        $("accentHex").textContent = presetAccent;
      }
      renderPreview();
    });

    document.querySelectorAll("[data-preview-mode]").forEach((btn) => {
      btn.addEventListener("click", () => setPreviewMode(btn.dataset.previewMode));
    });

    $("togglePaperBtn").addEventListener("click", () => {
      setPreviewMode(state.previewMode === "paper" ? "card" : "paper");
    });

    $("exportLayout").addEventListener("change", () => {
      if (state.previewMode !== "paper") setPreviewMode("paper");
      else renderPreview();
    });

    document.querySelectorAll("[data-gen-type]").forEach((btn) => {
      btn.addEventListener("click", () => {
        state.genType = btn.dataset.genType;
        document.querySelectorAll("[data-gen-type]").forEach((b) => b.classList.toggle("active", b === btn));
        $("genUrlFields").hidden = state.genType !== "url";
        $("genWifiFields").hidden = state.genType !== "wifi";
        $("genTextFields").hidden = state.genType !== "text";
        renderPreview();
      });
    });

    document.querySelectorAll(".chip[data-amt]").forEach((chip) => {
      chip.addEventListener("click", () => {
        if (chip.disabled) return;
        $("upiAmount").value = chip.dataset.amt;
        renderPreview();
      });
    });

    const liveIds = [
      "payeeName", "cardSubtitle", "showUpiIdText", "badgeInQrCenter", "customBadgeName",
      "upiAmount", "upiNote", "genUrlInput", "genTitleInput", "wifiSsid", "wifiPass", "wifiSec",
      "showWifiPass", "genTextInput", "qrStyle", "accentColor", "logoPlacement",
      "customCardBg", "customCardFg", "customQrBg", "customQrFg",
    ];
    const hexMap = {
      accentColor: "accentHex",
      customCardBg: "customBgHex",
      customCardFg: "customFgHex",
      customQrBg: "customQrBgHex",
      customQrFg: "customQrFgHex",
    };
    liveIds.forEach((id) => {
      const el = $(id);
      if (!el) return;
      el.addEventListener("input", () => {
        if (hexMap[id]) $(hexMap[id]).textContent = el.value;
        renderPreview();
      });
      el.addEventListener("change", renderPreview);
    });

    $("logoInput").addEventListener("change", (e) => handleImageFile(e.target.files[0], "logo"));
    $("qrDecodeInput").addEventListener("change", (e) => handleImageFile(e.target.files[0], "auto"));
    $("badgeLogoInput").addEventListener("change", (e) => handleImageFile(e.target.files[0], "badgeLogo"));

    $("clearLogoBtn").addEventListener("click", () => {
      state.logoImg = null;
      $("logoInput").value = "";
      $("clearLogoBtn").hidden = true;
      renderPreview();
    });

    $("clearBadgeLogoBtn").addEventListener("click", () => {
      state.badgeLogoImg = null;
      $("badgeLogoInput").value = "";
      $("clearBadgeLogoBtn").hidden = true;
      renderPreview();
    });

    const ws = $("workspaceArea");
    const overlay = $("dropOverlay");
    let dragCount = 0;
    ws.addEventListener("dragenter", (e) => {
      if (!e.dataTransfer || !Array.from(e.dataTransfer.types || []).includes("Files")) return;
      e.preventDefault();
      dragCount++;
      overlay.hidden = false;
    });
    ws.addEventListener("dragleave", (e) => {
      if (overlay.hidden) return;
      e.preventDefault();
      dragCount--;
      if (dragCount <= 0) {
        dragCount = 0;
        overlay.hidden = true;
      }
    });
    ws.addEventListener("dragover", (e) => {
      if (e.dataTransfer && Array.from(e.dataTransfer.types || []).includes("Files")) {
        e.preventDefault();
      }
    });
    ws.addEventListener("drop", (e) => {
      e.preventDefault();
      dragCount = 0;
      overlay.hidden = true;
      if (e.dataTransfer.files[0]) handleImageFile(e.dataTransfer.files[0], "auto");
    });
    window.addEventListener("paste", (e) => {
      const item = Array.from(e.clipboardData?.items || []).find((i) => i.type.startsWith("image/"));
      if (item) handleImageFile(item.getAsFile(), "auto");
    });

    $("saveProfileBtn").addEventListener("click", () => {
      const pa = getFullUpiId();
      if (!pa) return;
      const list = readProfiles();
      const name = $("payeeName").value.trim();
      const idx = list.findIndex((p) => p.pa === pa);
      if (idx >= 0) list[idx] = { pa, name };
      else list.push({ pa, name });
      try {
        localStorage.setItem(PROFILES_KEY, JSON.stringify(list));
      } catch {
        return;
      }
      loadProfiles();
    });
    $("profileSelect").addEventListener("change", (e) => {
      const list = readProfiles();
      const p = list[Number(e.target.value)];
      $("deleteProfileBtn").hidden = !p;
      if (!p) return;
      setUpiIdParts(p.pa);
      $("payeeName").value = p.name || "";
      renderPreview();
    });
    $("deleteProfileBtn").addEventListener("click", () => {
      const idx = Number($("profileSelect").value);
      const list = readProfiles();
      list.splice(idx, 1);
      try {
        localStorage.setItem(PROFILES_KEY, JSON.stringify(list));
      } catch {
        return;
      }
      loadProfiles();
    });

    $("downloadPngBtn").addEventListener("click", exportPng);
    $("downloadSvgBtn").addEventListener("click", exportSvg);
    $("downloadPdfBtn").addEventListener("click", exportPdf);
    $("copyLinkBtn").addEventListener("click", async () => {
      const txt = $("payloadText").textContent;
      try {
        await navigator.clipboard.writeText(txt);
        $("copyLinkBtn").textContent = "Copied!";
      } catch {
        $("copyLinkBtn").textContent = "Copy failed";
      }
      setTimeout(() => ($("copyLinkBtn").textContent = "Copy Link"), 1500);
    });

    // Preview Zoom + Full-Screen Lightbox
    const applyZoom = (nextZoom) => {
      state.zoom = Math.min(2.5, Math.max(1.0, Number(nextZoom.toFixed(2))));
      const canvas = $("previewCanvas");
      const st = $("previewStage");
      $("zoomResetBtn").textContent = `${Math.round(state.zoom * 100)}%`;
      $("zoomOutBtn").disabled = state.zoom <= 1;
      if (state.zoom === 1) {
        canvas.classList.remove("is-zoomed");
        canvas.style.width = "";
        canvas.style.height = "";
      } else {
        const ratio = canvas.width && canvas.height ? canvas.width / canvas.height : 640 / 840;
        const boxW = Math.max(200, st.clientWidth - 36);
        const boxH = Math.max(200, st.clientHeight - 36);
        let fitW = boxW;
        let fitH = fitW / ratio;
        if (fitH > boxH) {
          fitH = boxH;
          fitW = fitH * ratio;
        }
        canvas.classList.add("is-zoomed");
        canvas.style.width = `${Math.round(fitW * state.zoom)}px`;
        canvas.style.height = `${Math.round(fitH * state.zoom)}px`;
      }
    };
    $("zoomInBtn").addEventListener("click", () => applyZoom(state.zoom + 0.25));
    $("zoomOutBtn").addEventListener("click", () => applyZoom(state.zoom - 0.25));
    $("zoomResetBtn").addEventListener("click", () => applyZoom(1));

    $("resetAllBtn").addEventListener("click", () => {
      $("upiPrefix").value = "";
      $("upiHandle").value = "okicici";
      $("customHandleWrap").hidden = true;
      $("upiCustomHandle").value = "";
      $("payeeName").value = "";
      $("pspOverride").value = "auto";
      $("customBadgeFields").hidden = true;
      $("customBadgeName").value = "";
      $("cardSubtitle").value = "";
      $("showUpiIdText").checked = true;
      $("badgeInQrCenter").checked = true;
      $("upiAmount").value = "500";
      $("upiNote").value = "";
      $("cardTemplate").value = "paper";
      $("customSchemeFields").hidden = true;
      $("qrStyle").value = "rounded";
      $("accentColor").value = "#f59e0b";
      $("accentHex").textContent = "#f59e0b";
      state.logoImg = null;
      state.badgeLogoImg = null;
      $("logoInput").value = "";
      $("badgeLogoInput").value = "";
      $("clearLogoBtn").hidden = true;
      $("clearBadgeLogoBtn").hidden = true;
      applyZoom(1);
      setPreviewMode("card");
      setMainMode("upi");
      setAmountMode("open");
    });
    $("previewStage").addEventListener("wheel", (e) => {
      e.preventDefault();
      applyZoom(state.zoom + (e.deltaY < 0 ? 0.15 : -0.15));
    }, { passive: false });

    const openLightbox = (src, title) => {
      $("lightboxImg").src = src;
      $("lightboxTitle").textContent = title || "Full-Screen Preview";
      $("lightboxModal").hidden = false;
    };
    const closeLightbox = () => {
      $("lightboxModal").hidden = true;
    };

    // Drag-to-pan when zoomed (> 100%); plain click opens Full-Screen Lightbox
    const stage = $("previewStage");
    const canvasEl = $("previewCanvas");
    let panActive = false;
    let panMoved = false;
    let panStartX = 0;
    let panStartY = 0;
    let panScrollLeft = 0;
    let panScrollTop = 0;

    canvasEl.addEventListener("pointerdown", (e) => {
      if (state.zoom <= 1 || e.button !== 0) return;
      panActive = true;
      panMoved = false;
      panStartX = e.clientX;
      panStartY = e.clientY;
      panScrollLeft = stage.scrollLeft;
      panScrollTop = stage.scrollTop;
      canvasEl.classList.add("is-dragging");
      canvasEl.setPointerCapture(e.pointerId);
    });
    canvasEl.addEventListener("pointermove", (e) => {
      if (!panActive) return;
      const dx = e.clientX - panStartX;
      const dy = e.clientY - panStartY;
      if (Math.abs(dx) > 4 || Math.abs(dy) > 4) panMoved = true;
      stage.scrollLeft = panScrollLeft - dx;
      stage.scrollTop = panScrollTop - dy;
    });
    const endPan = () => {
      if (!panActive) return;
      panActive = false;
      canvasEl.classList.remove("is-dragging");
    };
    canvasEl.addEventListener("pointerup", endPan);
    canvasEl.addEventListener("pointercancel", endPan);

    let clickTimer = null;
    canvasEl.addEventListener("click", () => {
      if (panMoved) {
        panMoved = false;
        return;
      }
      clearTimeout(clickTimer);
      clickTimer = setTimeout(() => {
        openLightbox(canvasEl.toDataURL("image/png"), state.previewMode === "paper" ? "Paper Print Preview" : "QR Card Preview");
      }, 220);
    });
    canvasEl.addEventListener("dblclick", () => {
      clearTimeout(clickTimer);
      applyZoom(1);
    });
    $("fullscreenBtn").addEventListener("click", () => {
      openLightbox(canvasEl.toDataURL("image/png"), state.previewMode === "paper" ? "Paper Print Preview" : "QR Card Preview");
    });
    $("lightboxCloseBtn").addEventListener("click", closeLightbox);
    $("lightboxModal").addEventListener("click", (e) => {
      if (e.target === $("lightboxModal")) closeLightbox();
    });

    // Anchored Smoke QR Popover + click QR for full screen
    const setSmokeOpen = (open) => {
      $("smokePopover").hidden = !open;
      $("smokeBtn").setAttribute("aria-expanded", String(open));
    };
    $("smokeBtn").addEventListener("click", (e) => {
      e.stopPropagation();
      setSmokeOpen($("smokePopover").hidden);
    });
    $("smokeQrTrigger").addEventListener("click", () => {
      setSmokeOpen(false);
      openLightbox("assets/smoke-qr.png", "🚬 Buy me a smoke · Scan with any UPI app");
    });
    $("smokeCloseBtn").addEventListener("click", () => setSmokeOpen(false));
    document.addEventListener("click", (e) => {
      if (!$("smokePopover").hidden && !e.target.closest(".smoke-wrap")) {
        setSmokeOpen(false);
      }
    });
    window.addEventListener("keydown", (e) => {
      if (e.key === "Escape") {
        if (!$("lightboxModal").hidden) closeLightbox();
        else if (!$("smokePopover").hidden) setSmokeOpen(false);
      }
    });

    if (navigator.share) {
      $("shareCardBtn").hidden = false;
      $("shareCardBtn").addEventListener("click", () => {
        $("previewCanvas").toBlob(async (blob) => {
          if (!blob) return;
          const file = new File([blob], "onlyupi-card.png", { type: "image/png" });
          try {
            await navigator.share({ title: "OnlyUPI Payment Card", files: [file] });
          } catch {}
        });
      });
    }
  }

  preloadBrandSvgs();
  initNumericInputs();
  loadProfiles();
  bindEvents();
  setAmountMode("open");
})();
