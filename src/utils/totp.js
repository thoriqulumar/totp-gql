const speakeasy = require('speakeasy');
const QRCode = require('qrcode');

const generateTotpSecret = (email) => {
  const secret = speakeasy.generateSecret({
    name: email,
    issuer: 'TOTP App',
    length: 32,
  });

  return secret;
};

const generateQRCode = async (otpauthUrl) => {
  try {
    const qrCodeDataUrl = await QRCode.toDataURL(otpauthUrl);
    return qrCodeDataUrl;
  } catch (error) {
    throw new Error('Failed to generate QR code');
  }
};

const verifyTotpToken = (secret, token) => {
  return speakeasy.totp.verify({
    secret: secret,
    encoding: 'base32',
    token: token,
    window: 2,
  });
};

module.exports = {
  generateTotpSecret,
  generateQRCode,
  verifyTotpToken,
};
