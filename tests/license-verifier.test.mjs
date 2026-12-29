import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {
  verifyEnterpriseLicense,
  evaluateLicenseEntitlements,
  canonicalLicensePayload,
  getEditionEntitlements,
  getOfflineAiEntitlement,
} from '../src/enterprise/licenseVerifier.js';

const ownerPath = 'E:/project/_owner_license_tools/SAMPLE_OWNER_LICENSE.json';
const trialPath = 'E:/project/_owner_license_tools/SAMPLE_TRIAL_30D_LICENSE.json';
const hasOwnerSamples = fs.existsSync(ownerPath) && fs.existsSync(trialPath);

test('verifyEnterpriseLicense accepts valid owner subscription JSON and ENT1 token', { skip: !hasOwnerSamples }, async () => {
  const sample = JSON.parse(fs.readFileSync(ownerPath, 'utf8'));
  const resJson = await verifyEnterpriseLicense(sample);
  assert.equal(resJson.valid, true);
  assert.equal(resJson.entitlements.enterpriseActive, true);
  assert.equal(resJson.entitlements.offlineAiActive, true);
  assert.equal(resJson.entitlements.offlineAiPlan, 'subscription');

  const resToken = await verifyEnterpriseLicense(sample.token);
  assert.equal(resToken.valid, true);
  assert.equal(resToken.license.licenseId, sample.licenseId);
});

test('verifyEnterpriseLicense accepts valid 30-day trial license', { skip: !hasOwnerSamples }, async () => {
  const trial = JSON.parse(fs.readFileSync(trialPath, 'utf8'));
  const res = await verifyEnterpriseLicense(trial);
  assert.equal(res.valid, true);
  assert.equal(res.entitlements.offlineAiPlan, 'trial_30d');
  assert.equal(res.entitlements.offlineAiActive, true);
  assert.ok(res.entitlements.offlineAiDaysLeft >= 1 && res.entitlements.offlineAiDaysLeft <= 31);
});

test('verifyEnterpriseLicense rejects tampered companyName or offlineAiExpiresAt', { skip: !hasOwnerSamples }, async () => {
  const trial = JSON.parse(fs.readFileSync(trialPath, 'utf8'));
  const tamperedCompany = { ...trial, companyName: 'Hacker Corp' };
  const res1 = await verifyEnterpriseLicense(tamperedCompany);
  assert.equal(res1.valid, false);

  const tamperedExp = { ...trial, offlineAiExpiresAt: '2099-01-01T00:00:00.000Z' };
  const res2 = await verifyEnterpriseLicense(tamperedExp);
  assert.equal(res2.valid, false);
});

test('evaluateLicenseEntitlements keeps Enterprise active when 30-day Offline AI expires', () => {
  const { clean } = canonicalLicensePayload({
    version: 1,
    licenseId: 'ENT-EXP-TEST',
    companyName: 'PT Expired AI',
    issuedAt: '2026-01-01T00:00:00.000Z',
    enterpriseAccess: true,
    enterpriseExpiresAt: null,
    offlineAiPlan: 'trial_30d',
    offlineAiExpiresAt: '2026-02-01T00:00:00.000Z',
  });
  const ent = evaluateLicenseEntitlements(clean);
  assert.equal(ent.enterpriseActive, true);
  assert.equal(ent.offlineAiActive, false);
  assert.equal(ent.offlineAiExpired, true);
});

test('getOfflineAiEntitlement blocks missing license and clock rollback when lock is enforced', () => {
  const noLic = getOfflineAiEntitlement(null, { respectLocalUnlock: false });
  assert.equal(noLic.allowed, false);
  assert.equal(noLic.needsLicense, true);

  const tampered = getOfflineAiEntitlement({
    licenseId: 'ENT-CLOCK',
    companyName: 'Clock Test',
    enterpriseAccess: true,
    offlineAiPlan: 'trial_30d',
    offlineAiExpiresAt: '2099-01-01T00:00:00.000Z',
    signature: 'dummy',
    entitlements: { clockTampered: true },
  });
  assert.equal(tampered.allowed, false);
  assert.equal(tampered.needsRenewal, true);
});

test('getEditionEntitlements separates Pro website license from Enterprise Studio', () => {
  const proEnt = getEditionEntitlements({
    version: 1,
    licenseId: 'PRO-2026-TEST01',
    companyName: 'Pro Web Member',
    edition: 'Pro',
    enterpriseAccess: false,
    enterpriseExpiresAt: '2099-01-01T00:00:00.000Z',
    offlineAiPlan: 'subscription',
    offlineAiExpiresAt: '2099-01-01T00:00:00.000Z',
    signature: 'dummy',
  });
  assert.equal(proEnt.editionTier, 'pro');
  assert.equal(proEnt.proActive, true);
  assert.equal(proEnt.enterpriseActive, false);
  assert.equal(proEnt.canUpdateModels, true);

  const expiredPro = getEditionEntitlements({
    version: 1,
    licenseId: 'PRO-2026-EXP001',
    companyName: 'Expired Pro',
    edition: 'Pro',
    enterpriseAccess: false,
    enterpriseExpiresAt: '2026-01-01T00:00:00.000Z',
    offlineAiPlan: 'subscription',
    offlineAiExpiresAt: '2026-01-01T00:00:00.000Z',
    signature: 'dummy',
  });
  assert.equal(expiredPro.editionTier, 'offline');
  assert.equal(expiredPro.proActive, false);
  assert.equal(expiredPro.enterpriseActive, false);
});
