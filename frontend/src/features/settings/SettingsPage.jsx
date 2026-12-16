import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { FiAlertCircle, FiCheckCircle, FiLock, FiShoppingBag, FiUser } from "react-icons/fi";
import { useAuth } from "../../hooks/useAuth";
import { changeAccountPassword, updateAccountProfile } from "../../services/authService";
import "./SettingsPage.css";

function SettingsPage() {
    const { user, setAuthSession, logout } = useAuth();
    const navigate = useNavigate();

    const [fullName, setFullName] = useState(user?.fullName || "");
    const [accountMsg, setAccountMsg] = useState("");
    const [accountErr, setAccountErr] = useState("");
    const [isSavingAccount, setIsSavingAccount] = useState(false);

    const [currentPassword, setCurrentPassword] = useState("");
    const [newPassword, setNewPassword] = useState("");
    const [confirmPassword, setConfirmPassword] = useState("");
    const [passMsg, setPassMsg] = useState("");
    const [passErr, setPassErr] = useState("");
    const [isSavingPass, setIsSavingPass] = useState(false);

    const [notifPrefs, setNotifPrefs] = useState(() => {
        try {
            const raw = localStorage.getItem(`notif_prefs_${user?.id || "anon"}`);
            return raw ? JSON.parse(raw) : { inAppAlerts: true, bookingSound: false };
        } catch {
            return { inAppAlerts: true, bookingSound: false };
        }
    });

    const handleSaveAccount = async (e) => {
        e.preventDefault();
        setAccountMsg("");
        setAccountErr("");
        if (!fullName.trim()) {
            setAccountErr("Họ tên không được để trống.");
            return;
        }
        setIsSavingAccount(true);
        try {
            const res = await updateAccountProfile({ fullName: fullName.trim() });
            if (res?.data?.user) {
                setAuthSession({ user: res.data.user });
            }
            setAccountMsg(res?.message || "Cập nhật tài khoản thành công.");
        } catch (error) {
            setAccountErr(error.response?.data?.message || "Không thể cập nhật tài khoản.");
        } finally {
            setIsSavingAccount(false);
        }
    };

    const handleChangePassword = async (e) => {
        e.preventDefault();
        setPassMsg("");
        setPassErr("");
        if (!newPassword || newPassword.length < 6) {
            setPassErr("Mật khẩu mới phải có ít nhất 6 ký tự.");
            return;
        }
        if (newPassword !== confirmPassword) {
            setPassErr("Xác nhận mật khẩu mới không khớp.");
            return;
        }
        setIsSavingPass(true);
        try {
            const res = await changeAccountPassword({ currentPassword, newPassword });
            setPassMsg(res?.message || "Đổi mật khẩu thành công. Vui lòng đăng nhập lại.");
            setCurrentPassword("");
            setNewPassword("");
            setConfirmPassword("");
            logout();
            navigate("/login", {
                replace: true,
                state: { message: res?.message || "Đổi mật khẩu thành công. Vui lòng đăng nhập lại." }
            });
        } catch (error) {
            setPassErr(error.response?.data?.message || "Không thể đổi mật khẩu.");
        } finally {
            setIsSavingPass(false);
        }
    };

    const togglePref = (key) => {
        const next = { ...notifPrefs, [key]: !notifPrefs[key] };
        setNotifPrefs(next);
        localStorage.setItem(`notif_prefs_${user?.id || "anon"}`, JSON.stringify(next));
    };

    return (
        <div className="set-page">
            <div className="set-grid">
                <section className="dash-card">
                    <div className="dash-card__header">
                        <h2 className="dash-card__title">
                            <FiUser /> Thông tin tài khoản
                        </h2>
                    </div>

                    {accountErr && (
                        <div className="pm-alert pm-alert--error" role="alert">
                            <FiAlertCircle /> <span>{accountErr}</span>
                        </div>
                    )}
                    {accountMsg && (
                        <div className="pm-alert pm-alert--success" role="status">
                            <FiCheckCircle /> <span>{accountMsg}</span>
                        </div>
                    )}

                    <form className="set-form" onSubmit={handleSaveAccount}>
                        <div className="set-field">
                            <label>Email đăng nhập</label>
                            <input type="email" value={user?.email || ""} disabled />
                        </div>
                        <div className="set-field">
                            <label htmlFor="set-fullname">Họ tên</label>
                            <input
                                id="set-fullname"
                                type="text"
                                value={fullName}
                                onChange={(e) => setFullName(e.target.value)}
                                disabled={isSavingAccount}
                            />
                        </div>
                        <button type="submit" className="dash-btn dash-btn--primary" disabled={isSavingAccount}>
                            {isSavingAccount ? "Đang lưu..." : "Lưu thông tin"}
                        </button>
                    </form>
                </section>

                <section className="dash-card">
                    <div className="dash-card__header">
                        <h2 className="dash-card__title">
                            <FiLock /> Đổi mật khẩu
                        </h2>
                    </div>

                    {passErr && (
                        <div className="pm-alert pm-alert--error" role="alert">
                            <FiAlertCircle /> <span>{passErr}</span>
                        </div>
                    )}
                    {passMsg && (
                        <div className="pm-alert pm-alert--success" role="status">
                            <FiCheckCircle /> <span>{passMsg}</span>
                        </div>
                    )}

                    <form className="set-form" onSubmit={handleChangePassword}>
                        <div className="set-field">
                            <label htmlFor="set-curpass">Mật khẩu hiện tại</label>
                            <input
                                id="set-curpass"
                                type="password"
                                value={currentPassword}
                                onChange={(e) => setCurrentPassword(e.target.value)}
                                placeholder="Để trống nếu đăng nhập bằng Google lần đầu"
                                disabled={isSavingPass}
                            />
                        </div>
                        <div className="set-field">
                            <label htmlFor="set-newpass">Mật khẩu mới</label>
                            <input
                                id="set-newpass"
                                type="password"
                                value={newPassword}
                                onChange={(e) => setNewPassword(e.target.value)}
                                disabled={isSavingPass}
                            />
                        </div>
                        <div className="set-field">
                            <label htmlFor="set-confpass">Xác nhận mật khẩu mới</label>
                            <input
                                id="set-confpass"
                                type="password"
                                value={confirmPassword}
                                onChange={(e) => setConfirmPassword(e.target.value)}
                                disabled={isSavingPass}
                            />
                        </div>
                        <button type="submit" className="dash-btn dash-btn--primary" disabled={isSavingPass}>
                            {isSavingPass ? "Đang cập nhật..." : "Cập nhật mật khẩu"}
                        </button>
                    </form>
                </section>
            </div>

            <div className="set-grid">
                <section className="dash-card">
                    <div className="dash-card__header">
                        <h2 className="dash-card__title">Tùy chọn thông báo</h2>
                    </div>
                    <div className="set-toggles">
                        <label className="set-toggle-row">
                            <input
                                type="checkbox"
                                checked={notifPrefs.inAppAlerts}
                                onChange={() => togglePref("inAppAlerts")}
                            />
                            <span>Hiển thị thông báo lịch hẹn mới trên Header</span>
                        </label>
                        <label className="set-toggle-row">
                            <input
                                type="checkbox"
                                checked={notifPrefs.bookingSound}
                                onChange={() => togglePref("bookingSound")}
                            />
                            <span>Âm báo khi có lịch hẹn mới</span>
                        </label>
                    </div>
                </section>

                <section className="dash-card">
                    <div className="dash-card__header">
                        <h2 className="dash-card__title">
                            <FiShoppingBag /> Thông tin cửa hàng
                        </h2>
                    </div>
                    <p className="set-desc">
                        Chỉnh sửa tên tiệm, đường dẫn Bio, địa chỉ và màu chủ đề tại trang Quản lý cửa hàng.
                    </p>
                    <Link to="/dashboard/profile" className="dash-btn dash-btn--secondary">
                        Đi tới Quản lý cửa hàng
                    </Link>
                </section>
            </div>
        </div>
    );
}

export default SettingsPage;
