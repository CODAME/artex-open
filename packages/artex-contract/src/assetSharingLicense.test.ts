import { describe, expect, it } from "vitest";
import { checkLicenseCompatibility, getLicenseIncompatibilityReason } from "./assetSharing";

describe("checkLicenseCompatibility with a work's code licence (#8091)", () => {
  it.each(["mit", "apache-2.0", "bsd-3-clause", "cc0-1.0"])(
    "refuses a non-commercial asset under %s, as it does under CC BY",
    (codeLicense) => {
      expect(checkLicenseCompatibility(codeLicense, "cc_by_nc_4_0")).toBe(false);
      expect(checkLicenseCompatibility(codeLicense, "all_rights_reserved")).toBe(false);
      expect(checkLicenseCompatibility(codeLicense, "cc_by_4_0")).toBe(true);
      expect(getLicenseIncompatibilityReason(codeLicense, "cc_by_nc_4_0")).toMatch(/allows commercial use/);
    },
  );

  it("accepts CC0, public-domain and code-licensed assets under a code licence", () => {
    for (const asset of ["cc0-1.0", "pdm-1.0", "mit", "apache-2.0", "bsd-3-clause", "cc_by_4_0"]) {
      expect(checkLicenseCompatibility("mit", asset)).toBe(true);
      expect(getLicenseIncompatibilityReason("mit", asset)).toBeNull();
    }
  });

  it("accepts the same permissive assets under CC BY and CC BY-NC", () => {
    for (const asset of ["cc0-1.0", "pdm-1.0", "mit"]) {
      expect(checkLicenseCompatibility("cc_by_4_0", asset)).toBe(true);
      expect(checkLicenseCompatibility("cc_by_nc_4_0", asset)).toBe(true);
    }
  });

  it("keeps the media licences' rules as they were", () => {
    expect(checkLicenseCompatibility("cc_by_4_0", "cc_by_nc_4_0")).toBe(false);
    expect(checkLicenseCompatibility("cc_by_nc_4_0", "cc_by_4_0")).toBe(true);
    expect(checkLicenseCompatibility("all_rights_reserved", "cc_by_nc_4_0")).toBe(true);
    expect(getLicenseIncompatibilityReason("cc_by_4_0", "cc_by_nc_4_0")).toMatch(/CC BY license/);
  });
});
