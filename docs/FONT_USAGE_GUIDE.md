# SF Pro Font Implementation Guide

## Font Usage Reference

### 1. SF Pro Display Semibold
**Purpose**: Heading & Title Elements

#### Applications:
```
Page Titles (h1, h2)
├─ "Factory Inventory System" (Login)
├─ "Pilih Pabrik" (Factory Selector)
├─ "Pabrik 1" (Card Title)
├─ "Pabrik 2" (Card Title)
└─ Dashboard Page Headers

Form Labels
├─ "Username"
├─ "Password"
├─ Input Field Labels
└─ Form Section Headers

Card Statistics (Bold Numbers)
├─ "100" (Material Count)
├─ "50" (Product Count)
├─ "25" (Active PO)
└─ "30" (Active WO)
```

#### CSS Properties:
```css
font-family: 'SF Pro Display', sans-serif;
font-weight: 600; /* Already includes in font file */
font-size: 14px-42px; /* Varies by element */
```

#### Files Using SF Pro Display:
- `index.html` (@font-face)
- `ThemeContext.jsx` (headingFontFamily token)
- `Login.jsx` (Title element)
- `Login.css` (.ant-form-item-label)
- `AdminFactorySelector.jsx` (Header & Card titles)
- `AdminFactorySelector.css` (header h2, statistic content)

---

### 2. SF Pro Text Regular
**Purpose**: Body & Data Content

#### Applications:
```
Body Text
├─ "Sistem Manajemen Inventaris Pabrik" (Subtitle)
├─ "Selamat datang, [Name]!" (Welcome text)
└─ Paragraph descriptions

Form & Input Fields
├─ Input placeholder text
├─ Input value text
└─ Form field text

Table Content
├─ Cell data
├─ Row values
└─ Column text

Secondary Text
├─ Descriptions
├─ Hints
├─ Helper text
└─ Secondary labels

Checkboxes
├─ "Remember me"
└─ Other checkbox labels

Statistics Titles
├─ "Material"
├─ "Produk"
├─ "PO Aktif"
└─ "WO Aktif"
```

#### CSS Properties:
```css
font-family: 'SF Pro Text', sans-serif;
font-weight: 400; /* Already includes in font file */
font-size: 13px-16px; /* Varies by element */
```

#### Files Using SF Pro Text:
- `index.html` (@font-face)
- `index.css` (body font)
- `ThemeContext.jsx` (fontFamily token)
- `Login.jsx` (Text element)
- `Login.css` (.ant-input, .ant-checkbox-wrapper)
- `AdminFactorySelector.jsx` (Paragraph element)
- `AdminFactorySelector.css` (container, header secondary, card content)

---

### 3. SF Pro Rounded Medium
**Purpose**: Buttons & Interactive UI

#### Applications:
```
Primary Buttons
├─ "Login" Button
├─ "Pilih Pabrik 1" Button
├─ "Pilih Pabrik 2" Button
└─ Submit Buttons

Secondary Buttons
├─ "Cancel" Button
├─ "Back" Button
└─ Action Buttons

UI Interactive Elements
├─ Dropdown buttons
├─ Menu items
└─ Action links
```

#### CSS Properties:
```css
font-family: 'SF Pro Rounded', sans-serif;
font-weight: 500; /* Already includes in font file */
font-size: 14px-16px; /* Button text size */
```

#### Files Using SF Pro Rounded:
- `index.html` (@font-face)
- `ThemeContext.jsx` (buttonFontFamily token)
- `Login.css` (.login-button)
- `AdminFactorySelector.css` (.factory-select-btn)

---

## Page Structure Example

### Login Page

```
╔════════════════════════════════════════════╗
│                                            │
│  ┌─────────────────────────────────────┐  │
│  │         [Icon]                      │  │
│  │                                     │  │
│  │  Factory Inventory System           │  │ ← SF Pro Display (h2)
│  │  Sistem Manajemen Inventaris Pabrik│  │ ← SF Pro Text (subtitle)
│  └─────────────────────────────────────┘  │
│                                            │
│  ┌─────────────────────────────────────┐  │
│  │  Username                           │  │ ← SF Pro Display (label)
│  │  [input field]                      │  │ ← SF Pro Text (input)
│  │                                     │  │
│  │  Password                           │  │ ← SF Pro Display (label)
│  │  [input field]                      │  │ ← SF Pro Text (input)
│  │                                     │  │
│  │  ☑ Remember me                      │  │ ← SF Pro Text (checkbox)
│  │                                     │  │
│  │       [LOGIN BUTTON]                │  │ ← SF Pro Rounded (button)
│  └─────────────────────────────────────┘  │
│                                            │
╚════════════════════════════════════════════╝
```

### Factory Selector Page

```
╔════════════════════════════════════════════╗
│                                            │
│            [Icon] Pilih Pabrik             │ ← SF Pro Display (h2)
│                                            │
│  Selamat datang, [Name]!                   │ ← SF Pro Text (subtitle)
│  Pilih pabrik yang ingin Anda kelola.      │ ← SF Pro Text (description)
│                                            │
│  ┌──────────────────┐  ┌──────────────────┐│
│  │   [Icon]         │  │   [Icon]         ││
│  │  Pabrik 1        │  │  Pabrik 2        ││ ← SF Pro Display (titles)
│  │                  │  │                  ││
│  │ Material: 100    │  │ Material: 150    ││ ← SF Pro Text (title)
│  │ Produk: 50       │  │ Produk: 75       ││ ← SF Pro Display (value)
│  │ PO Aktif: 25     │  │ PO Aktif: 30     ││
│  │ WO Aktif: 30     │  │ WO Aktif: 40     ││
│  │                  │  │                  ││
│  │ [SELECT BUTTON]  │  │ [SELECT BUTTON]  ││ ← SF Pro Rounded (button)
│  └──────────────────┘  └──────────────────┘│
│                                            │
╚════════════════════════════════════════════╝
```

---

## Theme Integration

Semua 3 themes (Light, Dark Navy, Beige) menggunakan SF Pro fonts yang sama:

```javascript
// Light Theme
token: {
  fontFamily: "'SF Pro Text'",           // Body text
  headingFontFamily: "'SF Pro Display'",  // Headings
  buttonFontFamily: "'SF Pro Rounded'",   // Buttons
}

// Dark Navy Theme
token: {
  fontFamily: "'SF Pro Text'",           // Body text
  headingFontFamily: "'SF Pro Display'",  // Headings
  buttonFontFamily: "'SF Pro Rounded'",   // Buttons
}

// Beige Theme
token: {
  fontFamily: "'SF Pro Text'",           // Body text
  headingFontFamily: "'SF Pro Display'",  // Headings
  buttonFontFamily: "'SF Pro Rounded'",   // Buttons
}
```

---

## Font Rendering Quality

### OpenType Format
- **Format**: .otf (OpenType)
- **Features**: Advanced typography, ligatures, kerning
- **Quality**: Professional-grade Apple font
- **Display Method**: `font-display: swap`

### Fallback Chain
```css
font-family: 'SF Pro Display', 
             -apple-system, 
             BlinkMacSystemFont, 
             'Segoe UI', 
             sans-serif;
```

**Fallback Priority**:
1. SF Pro Display (OTF file)
2. -apple-system (macOS/iOS default)
3. BlinkMacSystemFont (Chromium default)
4. Segoe UI (Windows default)
5. Generic sans-serif

---

## Performance Characteristics

| Metric | Value |
|--------|-------|
| Font Files | 3 OTF files |
| Total Size | ~150-200 KB (combined) |
| Load Time | 0ms (local) |
| Rendering | Immediate (no network) |
| Caching | Browser cache |

### Local vs CDN Comparison

| Aspect | Local SF Pro | Google Poppins CDN |
|--------|--------------|-------------------|
| Load Source | Local file | External CDN |
| Latency | 0ms | 100-500ms |
| Bandwidth | Included | Additional |
| Offline Support | Yes | No |
| Version Control | Included | Version dependent |
| Files Needed | 3 | 7+ |

---

## CSS Class Reference

### Heading Elements (SF Pro Display)
```css
h1, h2, h3, h4, h5, h6 {
  font-family: 'SF Pro Display', sans-serif;
}

.ant-typography-heading {
  font-family: 'SF Pro Display', sans-serif;
}

.factory-selector-header h2 {
  font-family: 'SF Pro Display', sans-serif;
}

.login-card .ant-form-item-label > label {
  font-family: 'SF Pro Display', sans-serif;
}
```

### Body Elements (SF Pro Text)
```css
body {
  font-family: 'SF Pro Text', sans-serif;
}

p, span, .ant-typography {
  font-family: 'SF Pro Text', sans-serif;
}

.ant-input,
.ant-input-affix-wrapper {
  font-family: 'SF Pro Text', sans-serif;
}

.ant-checkbox-wrapper {
  font-family: 'SF Pro Text', sans-serif;
}
```

### Button Elements (SF Pro Rounded)
```css
button, .ant-btn {
  font-family: 'SF Pro Rounded', sans-serif;
}

.login-button,
.factory-select-btn {
  font-family: 'SF Pro Rounded', sans-serif;
}
```

---

## Testing Checklist

- [ ] SF Pro Display appears on all headings
- [ ] SF Pro Text appears on all body content
- [ ] SF Pro Rounded appears on all buttons
- [ ] Fonts load without delay
- [ ] No missing glyphs or substitutions
- [ ] Ligatures render correctly (if applicable)
- [ ] All 3 themes display fonts correctly
- [ ] Responsive layout with fonts intact
- [ ] Mobile/tablet rendering correct
- [ ] Dark mode fonts readable

---

**Font System Documentation**
**Date**: November 18, 2025
**Status**: ✅ Complete
