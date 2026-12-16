# CGTET Digital Study Portal — Prototype V1

## 1. GitHub setup
1. GitHub पर नई **Public** repository बनाएं: `cgtet`
2. इस ZIP की सभी फाइलें repository के root में upload/commit करें।
3. `assets/js/config.js` में `owner` को अपने GitHub username से बदलें। `repo` और `branch` जाँचें।
4. Repository → Settings → Pages → Deploy from a branch → `main` / `/ (root)` चुनें।
5. कुछ मिनट बाद GitHub Pages URL खोलें।

## 2. Auto-scan
पेज खुलने और **स्कैन करें** बटन दबाने पर browser GitHub REST API की recursive file tree पढ़ता है। कोई GitHub token वेबसाइट में नहीं रखा जाता। इसलिए यह केवल public repository के लिए है।

- `tests/**/*.html` → ऑनलाइन टेस्ट
- `pdf/books/**/*.{pdf,png,jpg,jpeg,webp}` → Books
- `pdf/notes/**/*.{pdf,png,jpg,jpeg,webp}` → Notes
- `pdf/old-paper/**/*.{pdf,png,jpg,jpeg,webp}` → पुराने प्रश्नपत्र

Subfolder का नाम वेबसाइट पर समूह/विषय के रूप में दिखता है। Old papers में year/Paper-1/subject जैसी nested folders का पूरा रास्ता समूह नाम में दिखेगा।

## 3. सुझाया गया फोल्डर ढाँचा
```text
cgtet/
├── index.html
├── assets/css/style.css
├── assets/js/config.js
├── assets/js/scanner.js
├── assets/js/main.js
├── pdf/
│   ├── books/{Hindi,English,Mathematics,Science,Social-Science}/
│   ├── notes/{Hindi,English,Mathematics,Science,Social-Science}/
│   └── old-paper/{2025,2024,2023}/
│       ├── Paper-1/{Hindi,English,Mathematics,EVS}/
│       └── Paper-2/{Hindi,English,Mathematics,Science,Social-Science}/
└── tests/
```

Git खाली folders को save नहीं करता। किसी नए folder को GitHub में दिखाने के लिए उसमें सामग्री या `.gitkeep` जैसी छोटी फाइल रखें।

## 4. महत्त्वपूर्ण सीमाएँ
- GitHub Pages static hosting है; यह browser से GitHub API के जरिए **पहले से commit की गई** फाइलें पढ़ता है। यह वेबसाइट पर सीधे upload करके GitHub में save नहीं करता।
- नई फाइलें दिखाने के लिए GitHub पर upload/commit करें, फिर पेज refresh या “स्कैन करें” दबाएं।
- Public API rate limits लागू होते हैं; हर सेकंड लगातार scan न करें।
- GitHub API की tree response में बहुत बड़ी repository के लिए `truncated` हो सकता है; इस prototype में ऐसी स्थिति स्पष्ट error के रूप में दिखाई जाती है।
- Test HTML raw file link से खुलता है; आगे बेहतर अनुभव के लिए GitHub Pages relative URL navigation जोड़ी जा सकती है।
- किसी भी private token या password को `config.js` में न डालें।

## 5. अभी क्या शामिल नहीं है
यह पहला UI + scanner prototype है। Admin upload panel, विषय/कक्षा metadata, search/filter, pagination, PDF preview/lightbox, image gallery और advanced test result system अगले चरण में जोड़े जा सकते हैं।
