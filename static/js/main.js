// Safe, robust main.js — avoids runtime errors when some DOM elements are missing
(function () {
  // Helper to safely query element by id
  const $ = (id) => document.getElementById(id);

  const urlInput = $("vidurl");
  const errorElement = $("urlError");
  const successElement = $("urlSuccess");
  const videoContainer = $("videoContainer");
  const iframe = videoContainer ? videoContainer.querySelector("iframe") : null;
  const form = $("youtubeForm");
  const downloadBtn = $("downloadBtn");
  const progressContainer = $("downloadProgress");
  const pasteBtn = $("pasteBtn");
  const langBtn = $("lang-toggle"); // زر تغيير اللغة

  let debounceTimer = null;

  // Patterns for validation and extraction
  const patterns = {
    standard:
      /^(?:https?:\/\/)?(?:www\.)?youtube\.com\/watch\?(?=.*v=([a-zA-Z0-9_-]{11}))(?:\S+)?$/,
    shortened:
      /^(?:https?:\/\/)?(?:www\.)?youtu\.be\/([a-zA-Z0-9_-]{11})(?:\S*)?$/,
    embed:
      /^(?:https?:\/\/)?(?:www\.)?youtube\.com\/embed\/([a-zA-Z0-9_-]{11})(?:\S*)?$/,
  };

  function extractVideoId(url) {
    if (!url) return null;
    const idPatterns = [
      /(?:v=|\/v\/|\/embed\/)([a-zA-Z0-9_-]{11})/,
      /youtu\.be\/([a-zA-Z0-9_-]{11})/,
      /youtube\.com\/shorts\/([a-zA-Z0-9_-]{11})/,
    ];
    for (const p of idPatterns) {
      const m = url.match(p);
      if (m && m[1]) return m[1];
    }
    for (const p of Object.values(patterns)) {
      const m = url.match(p);
      if (m && m[1]) return m[1];
    }
    return null;
  }

  function validateUrl(url) {
    if (!url) return false;
    return Object.values(patterns).some((pattern) => pattern.test(url));
  }

  function showError(message) {
    if (errorElement) {
      errorElement.textContent = message;
      errorElement.classList.add("show");
    }
    if (successElement) successElement.classList.remove("show");
  }

  function hideError() {
    if (errorElement) errorElement.classList.remove("show");
  }

  function showSuccess(message) {
    if (successElement) {
      successElement.textContent = message || "Valid URL";
      successElement.classList.add("show");
    }
    if (errorElement) errorElement.classList.remove("show");
  }

  function updateVideoPreview(url) {
    if (!videoContainer || !iframe) return;
    const videoId = extractVideoId(url);
    if (videoId) {
      iframe.src = `https://www.youtube.com/embed/${videoId}`;
      videoContainer.classList.add("show");
      videoContainer.style.display = "";
    } else {
      iframe.src = "";
      videoContainer.classList.remove("show");
      videoContainer.style.display = "none";
    }
  }

  // Paste button
  if (pasteBtn && urlInput) {
    pasteBtn.addEventListener("click", async () => {
      try {
        const text = await navigator.clipboard.readText();
        if (text) {
          urlInput.value = text;
          updateVideoPreview(text);
          if (validateUrl(text)) {
            hideError();
            showSuccess();
          } else {
            showError("Invalid YouTube URL");
          }
        }
      } catch (err) {
        showError("Unable to read clipboard");
      }
    });
  }

  // Input validation with debounce
  if (urlInput) {
    urlInput.addEventListener("input", () => {
      hideError();
      updateVideoPreview(urlInput.value.trim());
      clearTimeout(debounceTimer);
      debounceTimer = setTimeout(() => {
        const val = urlInput.value.trim();
        if (!val) {
          hideError();
          if (successElement) successElement.classList.remove("show");
          return;
        }
        if (validateUrl(val)) {
          hideError();
          showSuccess();
        } else {
          showError("Please enter a valid YouTube URL");
        }
      }, 450);
    });
  }

  // Form submission
  if (form) {
    form.addEventListener("submit", async (e) => {
      e.preventDefault();
      const url = urlInput ? urlInput.value.trim() : "";
      if (!validateUrl(url)) {
        showError("Invalid YouTube URL");
        return;
      }
      hideError();
      showSuccess("Starting download...");
      if (progressContainer) progressContainer.classList.add("show");
      if (downloadBtn) downloadBtn.disabled = true;

      try {
        const resp = await fetch(`/download?vidurl=${encodeURIComponent(url)}`);
        if (!resp.ok) {
          const json = await resp.json().catch(() => ({}));
          throw new Error(json.error || "Download failed");
        }
        const blob = await resp.blob();
        const cd = resp.headers.get("content-disposition") || "";
        let filename = "video.mp4";
        const m = cd.match(/filename="?([^"]+)"?/);
        if (m && m[1]) filename = m[1];
        const link = document.createElement("a");
        link.href = URL.createObjectURL(blob);
        link.download = filename;
        document.body.appendChild(link);
        link.click();
        link.remove();
      } catch (err) {
        showError(err.message || "Download error");
      } finally {
        if (progressContainer) progressContainer.classList.remove("show");
        if (downloadBtn) downloadBtn.disabled = false;
      }
    });
  }

  // === Language Toggle ===
  function toggleLanguage() {
    if (document.documentElement.lang === "en") {
      // Switch to Arabic
      document.documentElement.lang = "ar";
      document.documentElement.dir = "rtl";

      document.querySelectorAll(".lang-en").forEach((el) => (el.style.display = "none"));
      document.querySelectorAll(".lang-ar").forEach((el) => (el.style.display = "inline"));

      if (langBtn) langBtn.textContent = "English";
    } else {
      // Switch to English
      document.documentElement.lang = "en";
      document.documentElement.dir = "ltr";

      document.querySelectorAll(".lang-en").forEach((el) => (el.style.display = "inline"));
      document.querySelectorAll(".lang-ar").forEach((el) => (el.style.display = "none"));

      if (langBtn) langBtn.textContent = "عربي";
    }
  }

  if (langBtn) {
    langBtn.addEventListener("click", toggleLanguage);
  }

  // Auto-focus input
  if (urlInput) urlInput.focus();
})();
