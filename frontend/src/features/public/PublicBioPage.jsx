import { useEffect, useRef, useState } from "react";
import { Link, useParams } from "react-router-dom";
import {
    FiAlertCircle,
    FiCalendar,
    FiCheckCircle,
    FiClock,
    FiMapPin,
    FiMessageCircle,
    FiPhone
} from "react-icons/fi";
import {
    createPublicBooking,
    getPublicBio,
    getPublicPublishedPage,
    getPublicSlots,
    getPublicWebsiteOverview
} from "../../services/publicService";
import { useViewportDevice } from "../website/renderer/useViewportDevice";
import WebsiteRenderer from "../website/renderer/WebsiteRenderer";
import "./PublicBioPage.css";

const THEME_PALETTES = {
    pink: { grad: "linear-gradient(135deg, #f472b6 0%, #ec4899 100%)", accent: "#ec4899", soft: "#fdf2f8", text: "#be185d" },
    purple: { grad: "linear-gradient(135deg, #8b5cf6 0%, #7c3aed 100%)", accent: "#7c3aed", soft: "#f5f3ff", text: "#6d28d9" },
    blue: { grad: "linear-gradient(135deg, #60a5fa 0%, #2563eb 100%)", accent: "#2563eb", soft: "#eff6ff", text: "#1d4ed8" },
    green: { grad: "linear-gradient(135deg, #34d399 0%, #059669 100%)", accent: "#059669", soft: "#ecfdf5", text: "#047857" },
    orange: { grad: "linear-gradient(135deg, #fb923c 0%, #ea580c 100%)", accent: "#ea580c", soft: "#fff7ed", text: "#c2410c" }
};

const DAY_NAMES = {
    1: "Thứ 2",
    2: "Thứ 3",
    3: "Thứ 4",
    4: "Thứ 5",
    5: "Thứ 6",
    6: "Thứ 7",
    0: "Chủ Nhật"
};

const hoChiMinhDateFormatter = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Ho_Chi_Minh",
    year: "numeric",
    month: "2-digit",
    day: "2-digit"
});

const getTodayInHoChiMinh = () => hoChiMinhDateFormatter.format(new Date());

const getDayOfWeekFromDateStr = (dateStr) => {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(dateStr || "")) return null;
    const [y, m, d] = dateStr.split("-").map(Number);
    return new Date(Date.UTC(y, m - 1, d)).getUTCDay();
};

const formatCurrencyVND = (amount) =>
    new Intl.NumberFormat("vi-VN", { style: "currency", currency: "VND" }).format(Number(amount) || 0);

function PublicBioPage() {
    const { slug } = useParams();
    const viewportDevice = useViewportDevice("desktop");

    const [bioData, setBioData] = useState(null);
    const [publishedSitePages, setPublishedSitePages] = useState([]);
    const [publishedBioPage, setPublishedBioPage] = useState(null);
    const [isLoading, setIsLoading] = useState(true);
    const [loadError, setLoadError] = useState("");
    const [avatarError, setAvatarError] = useState(false);

    const [selectedService, setSelectedService] = useState(null);
    const [bookingDate, setBookingDate] = useState(() => getTodayInHoChiMinh());
    const [slotsInfo, setSlotsInfo] = useState({ isDayOff: false, availableSlots: [] });
    const [isLoadingSlots, setIsLoadingSlots] = useState(false);
    const [slotsError, setSlotsError] = useState("");
    const [slotsReloadNonce, setSlotsReloadNonce] = useState(0);
    const [selectedSlot, setSelectedSlot] = useState("");
    const slotsRequestIdRef = useRef(0);

    const [customerName, setCustomerName] = useState("");
    const [customerPhone, setCustomerPhone] = useState("");
    const [customerNote, setCustomerNote] = useState("");
    const [submitError, setSubmitError] = useState("");
    const [isSubmitting, setIsSubmitting] = useState(false);
    const [confirmedBooking, setConfirmedBooking] = useState(null);

    useEffect(() => {
        const controller = new AbortController();

        const load = async () => {
            try {
                const res = await getPublicBio(slug, controller.signal);
                const data = res?.data;
                setBioData(data);
                setLoadError("");
                if (data?.profile?.shopName) {
                    document.title = `${data.profile.shopName} - Đặt lịch trực tuyến | LongBio`;
                }

                try {
                    const overviewRes = await getPublicWebsiteOverview(slug, controller.signal);
                    const sitePages = overviewRes?.data?.pages || [];
                    setPublishedSitePages(sitePages);
                    const homeBio = sitePages.find((p) => p.pageType === "bio" || p.isHome);
                    if (homeBio?.slug) {
                        const pageRes = await getPublicPublishedPage(slug, homeBio.slug, controller.signal);
                        if (!controller.signal.aborted) {
                            setPublishedBioPage(pageRes?.data || null);
                        }
                    } else if (!controller.signal.aborted) {
                        setPublishedBioPage(null);
                    }
                } catch {
                    // Fallback gracefully to legacy Bio view when website overview is unavailable
                }
            } catch (error) {
                if (error.name === "CanceledError" || error.code === "ERR_CANCELED") {
                    return;
                }
                setLoadError(
                    error.response?.data?.message || "Không tìm thấy trang Bio này."
                );
            } finally {
                if (!controller.signal.aborted) {
                    setIsLoading(false);
                }
            }
        };

        load();
        return () => controller.abort();
    }, [slug]);

    useEffect(() => {
        const currentServiceId = selectedService?.id;
        if (!currentServiceId || !bookingDate || !slug) {
            slotsRequestIdRef.current += 1;
            return undefined;
        }

        const requestId = slotsRequestIdRef.current + 1;
        slotsRequestIdRef.current = requestId;
        const controller = new AbortController();

        const timerId = window.setTimeout(async () => {
            setIsLoadingSlots(true);
            setSlotsError("");
            try {
                const res = await getPublicSlots(slug, currentServiceId, bookingDate, controller.signal);
                if (controller.signal.aborted || requestId !== slotsRequestIdRef.current) {
                    return;
                }
                const nextSlotsInfo = res?.data || { isDayOff: false, availableSlots: [] };
                setSlotsInfo(nextSlotsInfo);
                setSlotsError("");
                setSelectedSlot((prev) =>
                    prev && nextSlotsInfo.availableSlots?.includes(prev) ? prev : ""
                );
            } catch (error) {
                if (
                    error.name === "CanceledError" ||
                    error.code === "ERR_CANCELED" ||
                    controller.signal.aborted ||
                    requestId !== slotsRequestIdRef.current
                ) {
                    return;
                }
                setSlotsInfo({ isDayOff: false, availableSlots: [] });
                setSelectedSlot("");
                setSlotsError(
                    error.response?.data?.message || "Không thể tải khung giờ trống. Vui lòng thử lại."
                );
            } finally {
                if (!controller.signal.aborted && requestId === slotsRequestIdRef.current) {
                    setIsLoadingSlots(false);
                }
            }
        }, 50);

        return () => {
            window.clearTimeout(timerId);
            controller.abort();
        };
    }, [slug, selectedService, bookingDate, slotsReloadNonce]);

    const handleSelectService = (svc) => {
        slotsRequestIdRef.current += 1;
        setSelectedService(svc);
        setSelectedSlot("");
        setSubmitError("");
        setSlotsError("");
        if (bookingDate) {
            setIsLoadingSlots(true);
        } else {
            setSlotsInfo({ isDayOff: false, availableSlots: [] });
            setIsLoadingSlots(false);
        }
    };

    const handleDateChange = (nextDate) => {
        slotsRequestIdRef.current += 1;
        setBookingDate(nextDate);
        setSelectedSlot("");
        setSubmitError("");
        setSlotsError("");
        if (!nextDate) {
            setSlotsInfo({ isDayOff: false, availableSlots: [] });
            setIsLoadingSlots(false);
        } else if (selectedService) {
            setIsLoadingSlots(true);
        }
    };

    const handleBookingSubmit = async (e) => {
        e.preventDefault();
        if (isSubmitting || isLoadingSlots || !selectedService) return;

        setSubmitError("");
        if (!bookingDate) {
            setSubmitError("Vui lòng chọn ngày đặt lịch.");
            return;
        }
        if (!selectedSlot || !slotsInfo.availableSlots.includes(selectedSlot)) {
            setSelectedSlot("");
            setSubmitError("Vui lòng chọn khung giờ đặt lịch hợp lệ.");
            return;
        }
        if (!customerName.trim()) {
            setSubmitError("Vui lòng nhập họ tên của bạn.");
            return;
        }
        if (!/^[0-9+\-\s().]{8,20}$/.test(customerPhone.trim())) {
            setSubmitError("Số điện thoại không hợp lệ (8–20 ký tự).");
            return;
        }

        setIsSubmitting(true);
        try {
            const res = await createPublicBooking(slug, {
                serviceId: selectedService.id,
                bookingDate,
                startTime: selectedSlot,
                customerName: customerName.trim(),
                customerPhone: customerPhone.trim(),
                customerNote: customerNote.trim()
            });
            setConfirmedBooking(res?.data?.booking || null);
        } catch (error) {
            const status = error.response?.status;
            const message = error.response?.data?.message;
            if (status === 409) {
                setSelectedSlot("");
                setIsLoadingSlots(true);
                setSlotsError("");
                setSlotsReloadNonce((prev) => prev + 1);
                setSubmitError(
                    message || "Khung giờ này vừa có người đặt. Vui lòng chọn khung giờ khác."
                );
            } else {
                setSubmitError(message || "Đặt lịch thất bại. Vui lòng thử lại.");
            }
        } finally {
            setIsSubmitting(false);
        }
    };

    if (isLoading) {
        return (
            <div className="pub-page">
                <div className="pub-card pub-center-msg">Đang tải trang đặt lịch...</div>
            </div>
        );
    }

    if (loadError || !bioData?.profile) {
        return (
            <div className="pub-page">
                <div className="pub-card pub-center-msg">
                    <FiAlertCircle style={{ fontSize: "28px", color: "#dc2626" }} />
                    <h2>Không tìm thấy cửa hàng</h2>
                    <p>{loadError || "Liên kết không hợp lệ."}</p>
                </div>
            </div>
        );
    }

    const { profile, services, availabilities } = bioData;

    if (publishedBioPage?.page?.documentJson) {
        const landingPages = publishedSitePages.filter((p) => p.pageType === "landing");
        return (
            <main className="wb-public-page">
                {landingPages.length > 0 && (
                    <nav className="wb-public-nav" aria-label="Trang cửa hàng">
                        {landingPages.map((lp) => (
                            <Link
                                key={lp.id}
                                to={`/public/${encodeURIComponent(slug)}/${encodeURIComponent(lp.slug)}`}
                                className="wb-public-nav__link"
                            >
                                {lp.name}
                            </Link>
                        ))}
                    </nav>
                )}
                <WebsiteRenderer
                    document={publishedBioPage.page.documentJson}
                    device={viewportDevice}
                    mode="public"
                    liveData={{
                        profile: publishedBioPage.profile || profile,
                        services: publishedBioPage.services || services || [],
                        availabilities: publishedBioPage.availabilities || availabilities || [],
                        assetsMap: publishedBioPage.assetsMap || {}
                    }}
                />
            </main>
        );
    }

    const palette = THEME_PALETTES[profile.themeColor] || THEME_PALETTES.pink;
    const initial = profile.shopName.trim().charAt(0).toUpperCase();
    const showAvatar = Boolean(profile.avatarUrl) && !avatarError;
    const todayInVn = getTodayInHoChiMinh();
    const selectedDayOfWeek = getDayOfWeekFromDateStr(bookingDate);
    const selectedDayAvailability =
        selectedDayOfWeek !== null
            ? availabilities.find((a) => Number(a.dayOfWeek) === selectedDayOfWeek)
            : null;
    const isAvailabilityUnconfigured =
        Boolean(bookingDate) && (availabilities.length === 0 || !selectedDayAvailability);

    return (
        <div className="pub-page" style={{ "--pub-accent": palette.accent, "--pub-soft": palette.soft, "--pub-text": palette.text }}>
            <main className="pub-container">
                <section className="pub-card pub-hero-card">
                    <div className="pub-banner" style={{ background: palette.grad }}>
                        <div className="pub-avatar">
                            {showAvatar ? (
                                <img
                                    src={profile.avatarUrl}
                                    alt={profile.shopName}
                                    onError={() => setAvatarError(true)}
                                />
                            ) : (
                                <span>{initial}</span>
                            )}
                        </div>
                    </div>

                    <div className="pub-profile-body">
                        <h1 className="pub-shop-name">{profile.shopName}</h1>
                        <div className="pub-slug-pill">longbio.vn/{profile.slug}</div>
                        {profile.bio && <p className="pub-bio">{profile.bio}</p>}

                        <div className="pub-contact-row">
                            {profile.address && (
                                <span className="pub-contact-chip">
                                    <FiMapPin /> {profile.address}
                                </span>
                            )}
                            {profile.phone && (
                                <a className="pub-contact-chip" href={`tel:${profile.phone}`}>
                                    <FiPhone /> {profile.phone}
                                </a>
                            )}
                            {profile.zaloUrl && (
                                <a className="pub-contact-chip" href={profile.zaloUrl} target="_blank" rel="noreferrer">
                                    <FiMessageCircle /> Zalo
                                </a>
                            )}
                            {profile.facebookUrl && (
                                <a className="pub-contact-chip" href={profile.facebookUrl} target="_blank" rel="noreferrer">
                                    Facebook
                                </a>
                            )}
                        </div>
                    </div>
                </section>

                {confirmedBooking ? (
                    <section className="pub-card pub-confirm-card">
                        <FiCheckCircle className="pub-confirm-icon" />
                        <h2>Đặt lịch thành công!</h2>
                        <p>Yêu cầu đặt lịch của bạn đang ở trạng thái <strong>Chờ xác nhận</strong>.</p>
                        <div className="pub-confirm-box">
                            <div><strong>Dịch vụ:</strong> {confirmedBooking.serviceName}</div>
                            <div><strong>Ngày &amp; Giờ:</strong> {confirmedBooking.bookingDate} · {confirmedBooking.startTime}</div>
                            <div><strong>Giá:</strong> {formatCurrencyVND(confirmedBooking.totalPrice)}</div>
                            <div><strong>Khách hàng:</strong> {confirmedBooking.customerName} ({confirmedBooking.customerPhone})</div>
                        </div>
                        <button
                            type="button"
                            className="pub-primary-btn"
                            onClick={() => {
                                setConfirmedBooking(null);
                                setSelectedSlot("");
                                setCustomerNote("");
                            }}
                        >
                            Đặt thêm lịch khác
                        </button>
                    </section>
                ) : (
                    <>
                        {/* Services List */}
                        <section className="pub-card pub-section-card">
                            <h2 className="pub-section-title">1. Chọn dịch vụ</h2>
                            {services.length === 0 ? (
                                <p className="pub-muted">Cửa hàng chưa cập nhật dịch vụ.</p>
                            ) : (
                                <div className="pub-services-list">
                                    {services.map((svc) => {
                                        const isSelected = selectedService?.id === svc.id;
                                        return (
                                            <button
                                                key={svc.id}
                                                type="button"
                                                className={`pub-service-item ${isSelected ? "is-selected" : ""}`}
                                                onClick={() => handleSelectService(svc)}
                                            >
                                                <div className="pub-service-item__info">
                                                    <div className="pub-service-item__name">{svc.name}</div>
                                                    {svc.description && (
                                                        <div className="pub-service-item__desc">{svc.description}</div>
                                                    )}
                                                    <div className="pub-service-item__meta">
                                                        <span><FiClock /> {svc.durationMinutes} phút</span>
                                                    </div>
                                                </div>
                                                <div className="pub-service-item__price">
                                                    {formatCurrencyVND(svc.price)}
                                                </div>
                                            </button>
                                        );
                                    })}
                                </div>
                            )}
                        </section>

                        {/* Booking Form */}
                        {selectedService && (
                            <section className="pub-card pub-section-card">
                                <h2 className="pub-section-title">2. Chọn ngày &amp; khung giờ</h2>

                                <div className="pub-date-field">
                                    <label htmlFor="pub-date">
                                        <FiCalendar /> Ngày hẹn
                                    </label>
                                    <input
                                        id="pub-date"
                                        type="date"
                                        min={todayInVn}
                                        value={bookingDate}
                                        onChange={(e) => handleDateChange(e.target.value)}
                                    />
                                </div>

                                <div className="pub-slots-wrap">
                                    {isLoadingSlots ? (
                                        <p className="pub-muted">Đang kiểm tra khung giờ trống...</p>
                                    ) : slotsError ? (
                                        <div className="pub-slots-error" role="alert">
                                            <div className="pub-slots-error__msg">
                                                <FiAlertCircle />
                                                <span>{slotsError}</span>
                                            </div>
                                            <button
                                                type="button"
                                                className="pub-retry-btn"
                                                onClick={() => {
                                                    setIsLoadingSlots(true);
                                                    setSlotsError("");
                                                    setSlotsReloadNonce((prev) => prev + 1);
                                                }}
                                            >
                                                Thử lại
                                            </button>
                                        </div>
                                    ) : !bookingDate ? (
                                        <p className="pub-muted">Vui lòng chọn ngày hẹn.</p>
                                    ) : isAvailabilityUnconfigured ? (
                                        <p className="pub-muted">Cửa hàng chưa cấu hình khung giờ hoạt động cho ngày này.</p>
                                    ) : slotsInfo.isDayOff ? (
                                        <p className="pub-muted">Cửa hàng nghỉ vào ngày này.</p>
                                    ) : slotsInfo.availableSlots.length === 0 ? (
                                        <p className="pub-muted">Không còn khung giờ trống cho ngày đã chọn.</p>
                                    ) : (
                                        <div className="pub-slots-grid">
                                            {slotsInfo.availableSlots.map((slot) => (
                                                <button
                                                    key={slot}
                                                    type="button"
                                                    className={`pub-slot-btn ${selectedSlot === slot ? "is-selected" : ""}`}
                                                    onClick={() => {
                                                        setSelectedSlot(slot);
                                                        setSubmitError("");
                                                    }}
                                                >
                                                    {slot}
                                                </button>
                                            ))}
                                        </div>
                                    )}
                                </div>

                                <form className="pub-form" onSubmit={handleBookingSubmit} noValidate>
                                    <h3 className="pub-sub-title">3. Thông tin khách hàng</h3>

                                    {submitError && (
                                        <div className="pub-alert-err" role="alert">
                                            <FiAlertCircle />
                                            <span>{submitError}</span>
                                        </div>
                                    )}

                                    <input
                                        type="text"
                                        placeholder="Họ và tên *"
                                        value={customerName}
                                        onChange={(e) => setCustomerName(e.target.value)}
                                        disabled={isSubmitting}
                                    />
                                    <input
                                        type="tel"
                                        placeholder="Số điện thoại *"
                                        value={customerPhone}
                                        onChange={(e) => setCustomerPhone(e.target.value)}
                                        disabled={isSubmitting}
                                    />
                                    <textarea
                                        rows={2}
                                        placeholder="Ghi chú cho tiệm (không bắt buộc)"
                                        value={customerNote}
                                        onChange={(e) => setCustomerNote(e.target.value)}
                                        disabled={isSubmitting}
                                    />

                                    <button type="submit" className="pub-primary-btn" disabled={isSubmitting || isLoadingSlots}>
                                        {isSubmitting ? "Đang gửi yêu cầu..." : "Xác nhận đặt lịch"}
                                    </button>
                                </form>
                            </section>
                        )}

                        {/* Weekly Hours */}
                        {availabilities.length > 0 && (
                            <section className="pub-card pub-section-card">
                                <h2 className="pub-section-title">Giờ hoạt động</h2>
                                <div className="pub-hours-list">
                                    {[1, 2, 3, 4, 5, 6, 0].map((d) => {
                                        const item = availabilities.find((a) => a.dayOfWeek === d);
                                        if (!item) return null;
                                        return (
                                            <div key={d} className="pub-hours-row">
                                                <span>{DAY_NAMES[d]}</span>
                                                <span>
                                                    {item.isDayOff ? "Nghỉ" : `${item.startTime} – ${item.endTime}`}
                                                </span>
                                            </div>
                                        );
                                    })}
                                </div>
                            </section>
                        )}
                    </>
                )}

                <footer className="pub-footer">Powered by LongBio</footer>
            </main>
        </div>
    );
}

export default PublicBioPage;
