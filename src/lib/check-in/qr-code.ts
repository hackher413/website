import QRCode from "qrcode";

/**
 * PNG data URL of the applicant's check-in QR code. Black on white so
 * scanners read it reliably on phones and printed tickets.
 */
export function checkInQrDataUrl(applicationId: string): Promise<string> {
  return QRCode.toDataURL(applicationId, {
    errorCorrectionLevel: "M",
    margin: 2,
    width: 288,
    color: { dark: "#000000", light: "#ffffff" },
  });
}
