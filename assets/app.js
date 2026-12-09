(() => {
  const LIMIT_COUNT = 99;
  const gallery = document.getElementById("gallery");
  if (!gallery) return;

  function buildUrl(post) {
    if (post.file_url) {
      return post.file_url.startsWith("http")
        ? post.file_url
        : `https://safebooru.org${post.file_url}`;
    }
    if (post.sample_url) {
      return post.sample_url.startsWith("http")
        ? post.sample_url
        : `https://safebooru.org${post.sample_url}`;
    }
    if (post.directory !== undefined && post.image) {
      return `https://safebooru.org/images/${post.directory}/${post.image}`;
    }
    if (post.directory !== undefined && post.hash) {
      return `https://safebooru.org/images/${post.directory}/${post.hash}.jpg`;
    }
    return null;
  }

  function render(urls) {
    const fragment = document.createDocumentFragment();
    urls.slice(0, LIMIT_COUNT).forEach((url) => {
      const img = document.createElement("img");
      img.src = url;
      img.loading = "lazy";
      img.decoding = "async";
      img.referrerPolicy = "no-referrer";
      img.alt = "";
      img.addEventListener("error", () => {
        img.style.display = "none";
      });
      fragment.appendChild(img);
    });
    gallery.appendChild(fragment);
  }

  async function loadImages() {
    try {
      const res = await fetch("/api/safebooru");
      if (!res.ok) return;
      const text = await res.text();
      let urls = [];

      try {
        const data = JSON.parse(text);
        if (Array.isArray(data)) {
          urls = data.map(buildUrl).filter(Boolean);
        }
      } catch {
        const xml = new DOMParser().parseFromString(text, "application/xml");
        urls = Array.from(xml.querySelectorAll("post"))
          .map((p) => p.getAttribute("file_url") || p.getAttribute("sample_url") || p.getAttribute("preview_url"))
          .filter(Boolean);
      }

      render(urls);
    } catch {}
  }

  loadImages();
})();
