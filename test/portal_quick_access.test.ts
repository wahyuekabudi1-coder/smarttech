import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

function runTests() {
  console.log('Running Portal Login Quick Access verification...');

  const footerSrc = fs.readFileSync(path.resolve('src/components/public/Footer.tsx'), 'utf8');
  const headerSrc = fs.readFileSync(path.resolve('src/components/public/Header.tsx'), 'utf8');
  const panelSrc = fs.readFileSync(
    path.resolve('src/components/public/PortalQuickAccessPanel.tsx'),
    'utf8'
  );

  // 1. Existing footer copyright trigger preserved, zero login button added to Header
  assert.ok(footerSrc.includes('id="copyright-trigger"'), 'Footer must preserve copyright trigger');
  assert.ok(
    footerSrc.includes('copyrightClicks >= 10 && copyrightClicks <= 13'),
    'Footer must keep existing 10-13 click trigger window'
  );
  assert.ok(footerSrc.includes('if (next >= 14)'), 'Footer must keep existing reset at click 14');
  assert.ok(
    !headerSrc.includes('/admin') && !headerSrc.includes('/portal') && !headerSrc.includes('Login'),
    'Header must NOT contain login buttons'
  );

  // 2. Two simple portal choices: Admin Portal & Client Portal
  assert.ok(panelSrc.includes('Admin Portal'), 'Panel must show Admin Portal choice');
  assert.ok(panelSrc.includes('Client Portal'), 'Panel must show Client Portal choice');
  assert.ok(panelSrc.includes('ADMIN PORTAL'), 'Panel must show ADMIN PORTAL heading');
  assert.ok(panelSrc.includes('CLIENT PORTAL'), 'Panel must show CLIENT PORTAL heading');

  // 3. Exact Copy notifications & Show/Hide password behavior
  assert.ok(panelSrc.includes("'Email copied'"), 'Panel must show "Email copied" notification');
  assert.ok(
    panelSrc.includes("'Password copied'"),
    'Panel must show "Password copied" notification'
  );
  assert.ok(panelSrc.includes('••••••••••••'), 'Password must be masked by default');
  assert.ok(
    panelSrc.includes("showPassword ? 'Hide' : 'Show'"),
    'Panel must provide Show/Hide password toggle'
  );
  assert.ok(!panelSrc.includes('Copy All'), 'Panel must stay simple without Copy All clutter');

  // 4. Mobile-safe compact design
  assert.ok(panelSrc.includes('max-w-[380px]'), 'Panel must be compact and fit inside smartphone screens');
  assert.ok(panelSrc.includes('max-h-[85dvh] overflow-y-auto'), 'Panel must scroll cleanly inside mobile viewport');

  // 5. Security: zero hardcoded passwords, server-side fetch, production disabled notice
  assert.ok(
    panelSrc.includes('/api/portal-access-info/${portal}'),
    'Panel must fetch credentials strictly from protected server-side endpoint'
  );
  assert.ok(
    panelSrc.includes('Akses quick login hanya tersedia di lingkungan pengujian.'),
    'Panel must show production-disabled message when server disables quick login'
  );
  for (const forbidden of ['PTN-8821', 'STAdm#', 'STCli#', 'admin123', 'password123']) {
    assert.ok(
      !panelSrc.includes(forbidden) && !footerSrc.includes(forbidden),
      `Hardcoded credential "${forbidden}" must NEVER appear in frontend source`
    );
  }

  console.log('✅ All Portal Login Quick Access assertions passed!');
}

runTests();
