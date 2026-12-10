const nodemailer = require("nodemailer");

const getMailCredentials = () => {
    const user = process.env.SMTP_USER || process.env.EMAIL_USER;
    const pass = process.env.SMTP_PASS || process.env.EMAIL_PASS;

    if (!user || !pass) {
        const error = new Error("Email service is not configured on the server.");
        error.statusCode = 503;
        throw error;
    }

    return { user, pass };
};

const createTransporter = () => {
    const { user, pass } = getMailCredentials();

    return {
        user,
        transporter: nodemailer.createTransport({
            host: process.env.SMTP_HOST || "smtp.gmail.com",
            port: Number(process.env.SMTP_PORT || 587),
            secure: Number(process.env.SMTP_PORT) === 465,
            auth: { user, pass }
        })
    };
};

const sendPasswordResetOtpEmail = async ({ toEmail, fullName, otp, expiresInMinutes = 10 }) => {
    const { user, transporter } = createTransporter();

    await transporter.sendMail({
        from: process.env.MAIL_FROM || `"LongBio" <${user}>`,
        to: toEmail,
        subject: "Mã OTP khôi phục mật khẩu LongBio",
        html: `
            <div style="font-family: Arial, sans-serif; max-width: 480px; margin: 0 auto; padding: 24px; border: 1px solid #ede9fe; border-radius: 16px;">
                <h2 style="margin: 0 0 12px; color: #5b21b6;">LongBio - Khôi phục mật khẩu</h2>
                <p style="margin: 0 0 12px; color: #334155;">Xin chào <strong>${fullName || toEmail}</strong>,</p>
                <p style="margin: 0 0 16px; color: #334155;">Mã OTP đặt lại mật khẩu của bạn là:</p>
                <div style="font-size: 28px; font-weight: 700; letter-spacing: 6px; text-align: center; padding: 14px; background-color: #f5f3ff; color: #5b21b6; border-radius: 12px; margin-bottom: 16px;">
                    ${otp}
                </div>
                <p style="margin: 0 0 8px; color: #64748b; font-size: 13px;">Mã có hiệu lực trong <strong>${expiresInMinutes} phút</strong> và chỉ sử dụng một lần.</p>
                <p style="margin: 0; color: #64748b; font-size: 13px;">Nếu bạn không yêu cầu khôi phục mật khẩu, vui lòng bỏ qua email này.</p>
            </div>
        `
    });
};

module.exports = { sendPasswordResetOtpEmail };
