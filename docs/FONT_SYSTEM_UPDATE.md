# Font System Update - SF Pro Implementation

## Overview
Sistem font telah diupdate dari Poppins ke kombinasi 3 SF Pro fonts untuk kesederhanaan dan konsistensi visual yang lebih baik.

## Font Configuration

### 1. SF Pro Display Semibold
- **Penggunaan**: Heading, Title, Labels
- **File**: `SF-Pro-Display-Semibold.otf`
- **Font Weight**: 600 (Semibold)
- **Aplikasi**:
  - Title level 2, 3 (Page headings, section titles)
  - Form labels
  - Card statistics content (bold numbers)

### 2. SF Pro Text Regular
- **Penggunaan**: Body Text, Data, Paragraph
- **File**: `SF-Pro-Text-Regular.otf`
- **Font Weight**: 400 (Regular)
- **Aplikasi**:
  - Body text, paragraphs
  - Input fields
  - Table content
  - Secondary text (subtitles, descriptions)
  - Checkbox labels
  - Statistics titles

### 3. SF Pro Rounded Medium
- **Penggunaan**: Buttons, UI Components
- **File**: `SF-Pro-Rounded-Medium.otf`
- **Font Weight**: 500 (Medium)
- **Aplikasi**:
  - Primary buttons
  - Secondary buttons
  - Interactive UI elements

## File Changes

### Font Files Location
- **Source**: `/pros/fonts/Fonts/`
- **Destination**: `/frontend/public/fonts/`
- Files copied:
  - `SF-Pro-Display-Semibold.otf`
  - `SF-Pro-Text-Regular.otf`
  - `SF-Pro-Rounded-Medium.otf`

### CSS & HTML Updates

#### 1. `frontend/public/index.html`
- Replaced Google Fonts Poppins import dengan @font-face declarations
- Added 3 @font-face rules untuk SF Pro fonts
- Font files diload dari `/fonts/` directory di public folder

#### 2. `frontend/src/index.css`
- Updated body font-family: `'SF Pro Text'` (untuk body content)
- Global fallback chain untuk font consistency

#### 3. `frontend/src/context/ThemeContext.jsx`
- Updated semua 3 themes (light, darkNavy, beige) dengan:
  - `fontFamily`: SF Pro Text (body text)
  - `headingFontFamily`: SF Pro Display (headings) - custom token
  - `buttonFontFamily`: SF Pro Rounded (buttons) - custom token
- Fonts berlaku ke semua Ant Design components

#### 4. `frontend/src/pages/auth/Login.css`
- Login container: `'SF Pro Text'`
- Form labels: `'SF Pro Display'`
- Input fields: `'SF Pro Text'`
- Login button: `'SF Pro Rounded'`
- Checkbox text: `'SF Pro Text'`

#### 5. `frontend/src/pages/auth/Login.jsx`
- Title: `'SF Pro Display'` (factory system name)
- Subtitle: `'SF Pro Text'` (system description)

#### 6. `frontend/src/pages/dashboard/AdminFactorySelector.css`
- Container: `'SF Pro Text'`
- Header h2: `'SF Pro Display'`
- Header secondary: `'SF Pro Text'`
- Card content: `'SF Pro Text'`
- Statistic title: `'SF Pro Text'`
- Statistic content: `'SF Pro Display'`
- Button: `'SF Pro Rounded'`

#### 7. `frontend/src/pages/dashboard/AdminFactorySelector.jsx`
- Header title: `'SF Pro Display'`
- Header subtitle: `'SF Pro Text'`
- Factory card titles: `'SF Pro Display'`

## Font Hierarchy

```
Page Title/Heading (h1, h2, h3)
    ↓
    SF Pro Display Semibold
    
Body Text/Paragraph/Data
    ↓
    SF Pro Text Regular
    
Buttons/Interactive UI
    ↓
    SF Pro Rounded Medium
```

## Browser Support
- Font format: **OpenType (OTF)**
- `font-display: swap` untuk optimal loading
- Fallback chain: `-apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif`

## Performance Notes
- Local font files menghindari external CDN dependencies
- 3 font files (minimal) untuk optimal loading speed
- Fonts akan langsung tersedia setelah build tanpa network requests

## Implementation Details

### Font @font-face Declaration
```css
@font-face {
  font-family: 'SF Pro Display';
  src: url('%PUBLIC_URL%/fonts/SF-Pro-Display-Semibold.otf') format('opentype');
  font-weight: 600;
  font-style: normal;
  font-display: swap;
}

@font-face {
  font-family: 'SF Pro Text';
  src: url('%PUBLIC_URL%/fonts/SF-Pro-Text-Regular.otf') format('opentype');
  font-weight: 400;
  font-style: normal;
  font-display: swap;
}

@font-face {
  font-family: 'SF Pro Rounded';
  src: url('%PUBLIC_URL%/fonts/SF-Pro-Rounded-Medium.otf') format('opentype');
  font-weight: 500;
  font-style: normal;
  font-display: swap;
}
```

## Next Steps for Users
1. Clear browser cache (Ctrl+Shift+R untuk hard reload)
2. Verify fonts display correctly di login, factory selector, dan dashboard
3. Test all themes (Light, Dark Navy, Beige) untuk memastikan font consistency
4. Check font rendering di berbagai halaman

## Rollback Instructions
Jika perlu rollback ke Poppins:
1. Update `index.html` untuk mengembalikan Google Fonts import
2. Update semua CSS files dan JSX untuk mengubah font-family kembali ke Poppins
3. Hapus `/frontend/public/fonts/` directory

---
**Date Updated**: November 18, 2025
**Status**: ✅ Complete
