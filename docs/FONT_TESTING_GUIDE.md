# Font Implementation Testing Guide

## Pre-Testing Setup

### Step 1: Hard Reload Browser
Clear browser cache untuk memastikan fonts yang baru dimuat.

**Windows:**
```
Chrome/Edge:  Ctrl + Shift + R
Firefox:      Ctrl + Shift + R
```

**Mac:**
```
Chrome/Safari/Edge:  Cmd + Shift + R
```

**Alternative (via DevTools):**
1. Press `F12` to open DevTools
2. Right-click on Refresh button (↻)
3. Select "Empty cache and hard reload"

### Step 2: Check Fonts in Browser
Buka DevTools dan inspect elemen untuk verify fonts dimuat.

```
F12 → Elements → Pilih elemen → Styles tab
Cari "font-family" line untuk verifikasi font yang digunakan
```

---

## Testing Scenarios

### Test 1: Login Page Font Rendering

#### Locations to Check:
- [ ] **Title**: "Factory Inventory System"
  - Expected Font: SF Pro Display Semibold
  - Visual: Thick, bold letters
  - DevTools Check: `font-family: 'SF Pro Display'`

- [ ] **Subtitle**: "Sistem Manajemen Inventaris Pabrik"
  - Expected Font: SF Pro Text Regular
  - Visual: Regular weight, readable
  - DevTools Check: `font-family: 'SF Pro Text'`

- [ ] **Form Labels**: "Username", "Password"
  - Expected Font: SF Pro Display Semibold
  - Visual: Bold, clear labels
  - DevTools Check: `font-family: 'SF Pro Display'`

- [ ] **Input Fields**: Text dalam input boxes
  - Expected Font: SF Pro Text Regular
  - Visual: Regular text untuk input
  - DevTools Check: `font-family: 'SF Pro Text'`

- [ ] **Remember Me**: Checkbox text
  - Expected Font: SF Pro Text Regular
  - Visual: Regular weight text
  - DevTools Check: `font-family: 'SF Pro Text'`

- [ ] **Login Button**: Text "MASUK" atau "LOGIN"
  - Expected Font: SF Pro Rounded Medium
  - Visual: Rounded appearance, slightly curved
  - DevTools Check: `font-family: 'SF Pro Rounded'`

#### Visual Comparison:
```
BEFORE (Poppins):
- Fonts terlihat lebih geometric/sharp
- Semua menggunakan 1 jenis font

AFTER (SF Pro):
- Headings terlihat lebih bold dan prominent
- Body text lebih legible dan clean
- Buttons terlihat lebih rounded dan user-friendly
```

---

### Test 2: Factory Selector Page Font Rendering

#### Header Section:
- [ ] **Main Title**: "Pilih Pabrik"
  - Font: SF Pro Display Semibold
  - Size: 42px
  - Weight: Semibold
  - Check: Thick, prominent title

- [ ] **Welcome Text**: "Selamat datang, [Name]!"
  - Font: SF Pro Text Regular
  - Size: 16px
  - Check: Clean, readable text

- [ ] **Description**: "Pilih pabrik yang ingin Anda kelola."
  - Font: SF Pro Text Regular
  - Size: 16px
  - Check: Regular weight, secondary text appearance

#### Card Section:
- [ ] **Card Titles**: "Pabrik 1", "Pabrik 2"
  - Font: SF Pro Display Semibold
  - Check: Bold, stand out dari statistik

- [ ] **Statistic Labels**: "Material", "Produk", "PO Aktif", "WO Aktif"
  - Font: SF Pro Text Regular
  - Size: 13px
  - Check: Small, secondary labels

- [ ] **Statistic Values**: "100", "50", "25", "30"
  - Font: SF Pro Display Semibold
  - Check: Bold numbers, prominent values

- [ ] **Select Buttons**: "Pilih Pabrik 1", "Pilih Pabrik 2"
  - Font: SF Pro Rounded Medium
  - Check: Button text terlihat rounded dan interactive

#### Gradient & Visual Check:
- [ ] Card gradients dari black (#000000) ke dark gray (#2d2d2d)
- [ ] White text pada dark background memiliki contrast yang baik
- [ ] Fonts tidak blur atau pixelated

---

### Test 3: Dashboard Font Rendering

#### Header Elements:
- [ ] Page titles (h2)
  - Font: SF Pro Display Semibold
  - Check: Bold, clear hierarchy

- [ ] Section titles (h3)
  - Font: SF Pro Display Semibold
  - Check: Consistent with page title style

#### Body Content:
- [ ] Table data
  - Font: SF Pro Text Regular
  - Check: Clean, readable in table cells

- [ ] Form fields
  - Font: SF Pro Text Regular
  - Check: Input text clear dan legible

- [ ] Descriptions, hints
  - Font: SF Pro Text Regular
  - Check: Secondary text support

#### Interactive Elements:
- [ ] Buttons
  - Font: SF Pro Rounded Medium
  - Check: Button text rounded appearance

- [ ] Links
  - Font: SF Pro Text Regular atau Rounded
  - Check: Interactive text clear

---

### Test 4: Theme Consistency

#### Light Theme (Default)
- [ ] All heading fonts consistent (SF Pro Display)
- [ ] All body text consistent (SF Pro Text)
- [ ] All buttons consistent (SF Pro Rounded)
- [ ] No font fallbacks visible

#### Dark Navy Theme
Lakukan theme switching via settings:

- [ ] Fonts terlihat sama dengan light theme
- [ ] No font changes despite color change
- [ ] Text readable dengan dark background

#### Beige Theme
- [ ] Fonts terlihat sama dengan other themes
- [ ] Warm color palette maintain font consistency
- [ ] Text readable dengan beige background

#### Verification:
```
1. Login → Factory Selector
2. Click theme switcher (if available)
3. Switch between Light, Dark Navy, Beige
4. Verify fonts remain SF Pro (tidak berubah)
5. Verify text readable di semua themes
```

---

### Test 5: Responsive Design

#### Desktop (1920px+)
- [ ] Login page fonts display correctly
- [ ] Factory selector 2-column layout
- [ ] All fonts readable pada ukuran desktop
- [ ] No font size issues

#### Tablet (768px - 1024px)
- [ ] Login page responsive
- [ ] Factory cards adjust to tablet width
- [ ] Fonts tetap readable
- [ ] No overflow atau truncation

#### Mobile (320px - 767px)
- [ ] Login page fonts readable
- [ ] Factory selector card stacked vertically
- [ ] Button text tidak terpotong
- [ ] All fonts scale appropriately

#### DevTools Test:
```
F12 → Toggle Device Toolbar (Ctrl+Shift+M)
Test sizes:
- iPhone 12/13 (390px)
- iPad (768px)
- Desktop (1920px)
```

---

### Test 6: Font Loading Performance

#### Check Loading Time:
```
F12 → Network tab → Reload page
Cari file dengan nama "SF-Pro-*.otf"
Verifikasi:
- File loaded dari public/fonts/
- Size masuk akal (~30-50KB per font)
- Load time < 100ms
```

#### Check Font Availability:
```
F12 → Console → Paste:
document.fonts.ready.then(() => {
  console.log('All fonts loaded');
  document.querySelectorAll('*').forEach(el => {
    const font = window.getComputedStyle(el).fontFamily;
    if (!font.includes('SF Pro')) console.log(el, font);
  });
});
```

---

### Test 7: Special Characters & Glyphs

#### Test Text:
```
SF Pro Display: ABCabc123!@# ÀÉÎÖÜ
SF Pro Text: The quick brown fox jumps over lazy dog
SF Pro Rounded: Action • Explore × Settings
```

#### Verification Points:
- [ ] Accented characters (À, É, Î, Ö, Ü) render correctly
- [ ] Numbers (0-9) display properly
- [ ] Special characters (!@#$%^&*) visible
- [ ] No replacement glyphs (boxes/diamonds)

---

## Troubleshooting Guide

### Issue 1: Fonts Still Show as Poppins

**Cause**: Browser cache not cleared properly

**Solution**:
1. Hard reload dengan `Ctrl+Shift+R` (bukan Ctrl+R)
2. Clear entire browser cache:
   - Chrome: Settings → Privacy → Clear browsing data
   - Firefox: History → Clear Recent History
3. Restart browser completely
4. Reload page

### Issue 2: Font File Not Found (404)

**Cause**: Font files tidak ada di `/frontend/public/fonts/`

**Solution**:
1. Verify fonts copied:
   ```powershell
   dir C:\prototype\pros\frontend\public\fonts\
   ```
   Harus menunjukkan:
   - SF-Pro-Display-Semibold.otf
   - SF-Pro-Text-Regular.otf
   - SF-Pro-Rounded-Medium.otf

2. Check index.html font paths:
   - Harus menggunakan `%PUBLIC_URL%/fonts/...`
   - Bukan hardcoded path

3. Rebuild frontend:
   ```powershell
   npm run build
   ```

### Issue 3: Fonts Look Blurry or Pixelated

**Cause**: Font rendering issue atau antialiasing

**Solution**:
1. Check CSS:
   ```css
   -webkit-font-smoothing: antialiased;
   -moz-osx-font-smoothing: grayscale;
   ```

2. Verify font file integrity:
   - Pastikan OTF files tidak corrupt
   - File size ~30-50KB normal
   - Try re-copy files dari source

3. Check OS font rendering:
   - Windows: Settings → Ease of Access → Display
   - Ensure "Make text clearer" enabled

### Issue 4: Only Some Fonts Load

**Cause**: Partial update atau caching issue

**Solution**:
1. Verify semua 3 fonts ada di public/fonts/
2. Check index.html memiliki semua 3 @font-face declarations
3. Hard clear cache:
   ```
   Delete: %AppData%\Local\[Browser]\User Data\Default\Code Cache\
   ```

### Issue 5: Theme Switcher Not Applying Fonts

**Cause**: ThemeContext tidak properly configured

**Solution**:
1. Verify ThemeContext.jsx memiliki fontFamily token di semua 3 themes
2. Check ConfigProvider wrapping aplikasi dengan theme token
3. Inspect element → Styles → Verify correct font-family applied

---

## Sign-Off Checklist

Setelah semua tests pass, tandai checklist ini:

### Font Files
- [ ] 3 font files ada di `/frontend/public/fonts/`
- [ ] Files tidak corrupt (size reasonable)
- [ ] Files dapat diakses via browser

### Code Updates
- [ ] index.html memiliki @font-face declarations
- [ ] index.css memiliki SF Pro Text di body
- [ ] ThemeContext.jsx memiliki 3 fonts di semua themes
- [ ] Login.jsx & .css menggunakan SF Pro fonts
- [ ] AdminFactorySelector.jsx & .css menggunakan SF Pro fonts

### Visual Verification
- [ ] Login page fonts correct
- [ ] Factory selector fonts correct
- [ ] Dashboard fonts correct
- [ ] All 3 themes display fonts correctly

### Performance
- [ ] Fonts load < 100ms
- [ ] No font file 404 errors
- [ ] No console errors related fonts
- [ ] No visual artifacts (blur, pixelation)

### Cross-Browser (if applicable)
- [ ] Chrome/Edge: ✓
- [ ] Firefox: ✓
- [ ] Safari: ✓

### Responsive
- [ ] Mobile: ✓
- [ ] Tablet: ✓
- [ ] Desktop: ✓

---

## Success Criteria

✅ **All Tests Pass When:**

1. ✅ SF Pro Display terlihat di semua headings
2. ✅ SF Pro Text terlihat di semua body content
3. ✅ SF Pro Rounded terlihat di semua buttons
4. ✅ No Poppins font references anywhere
5. ✅ Fonts load quickly (< 100ms)
6. ✅ Text readable di semua theme dan screen size
7. ✅ No console errors
8. ✅ No visual artifacts

---

**Testing Date**: _______________
**Tested By**: _______________
**Status**: ☐ Pass ☐ Fail

**Notes**: _______________________________________________________________

---

**Last Updated**: November 18, 2025
