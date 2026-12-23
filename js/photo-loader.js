(function () {
  const SHEET_CSV_URL = "https://docs.google.com/spreadsheets/d/1S7pWMCIsPIg6JbU_2A0aQkXmYSVgsAG_9Hqb7Z10rEs/gviz/tq?tqx=out:csv";

  // Tag the existing photos with spot names, so the HTML needs no attribute edits.
  // Each current image stays in place until the sheet has a link for its spot.
  const SPOTS = {
    "book-market-grand-opening.PNG": "Grand Opening Photo",
    "book-market-stacks.PNG": "First Move Photo",
    "book-market-crest-hill.PNG": "Second Move Photo",
    "book-market-writer.jpg": "WriteOn Joliet Photo",
    "book-market-book-club.jpg": "Neighborhood Favorite Photo",
    "book-market-books.PNG": "Today Photo"
  };
  Object.keys(SPOTS).forEach((file) => {
    const img = document.querySelector(`img[src="images/${file}"]`);
    if (img) img.setAttribute("data-photo-spot", SPOTS[file]);
  });

  function toDirectImageUrl(url) {
    if (!url) return url;
    const driveMatch = url.match(/\/d\/([a-zA-Z0-9_-]+)/) || url.match(/[?&]id=([a-zA-Z0-9_-]+)/);
    if (driveMatch && driveMatch[1]) {
      return `https://lh3.googleusercontent.com/d/${driveMatch[1]}`;
    }
    return url;
  }

  function parseCsv(text) {
    const rows = [];
    let row = [], field = "", inQuotes = false;

    for (let i = 0; i < text.length; i++) {
      const char = text[i];
      const next = text[i + 1];

      if (inQuotes) {
        if (char === '"' && next === '"') { field += '"'; i++; }
        else if (char === '"') { inQuotes = false; }
        else { field += char; }
      } else {
        if (char === '"') inQuotes = true;
        else if (char === ',') { row.push(field); field = ""; }
        else if (char === '\n' || char === '\r') {
          if (field !== "" || row.length) { row.push(field); rows.push(row); }
          row = []; field = "";
          if (char === '\r' && next === '\n') i++;
        } else { field += char; }
      }
    }
    if (field !== "" || row.length) { row.push(field); rows.push(row); }
    return rows;
  }

  // Swap an image only after the new one loads, so a bad link never leaves a broken photo.
  function swapPhoto(el, url, spot) {
    const test = new Image();
    test.onload = () => {
      if (el.tagName === "IMG") {
        el.src = url;
      } else {
        el.style.backgroundImage = `url("${url}")`;
      }
    };
    test.onerror = () => {
      console.warn(`Photo loader: could not load "${spot}". Check that the Drive file is shared with anyone with the link.`, url);
    };
    test.src = url;
  }

  fetch(SHEET_CSV_URL)
    .then((res) => {
      if (!res.ok) throw new Error(`Sheet fetch failed: ${res.status}`);
      return res.text();
    })
    .then((csvText) => {
      const rows = parseCsv(csvText);
      if (!rows.length) return;

      const header = rows[0].map((h) => h.trim().toLowerCase());
      const spotIdx = header.indexOf("spot");
      const linkIdx = header.indexOf("photo link");
      if (spotIdx === -1 || linkIdx === -1) {
        console.warn('Photo loader: sheet needs "Spot" and "Photo Link" headers. Found:', header);
        return;
      }

      const photoMap = {};
      for (let i = 1; i < rows.length; i++) {
        const spot = (rows[i][spotIdx] || "").trim();
        const link = (rows[i][linkIdx] || "").trim();
        if (spot && link) photoMap[spot] = toDirectImageUrl(link);
      }

      document.querySelectorAll("[data-photo-spot]").forEach((el) => {
        const spot = el.getAttribute("data-photo-spot");
        const url = photoMap[spot];
        if (url) swapPhoto(el, url, spot);
      });
    })
    .catch((err) => console.error("Photo loader:", err));
})();
