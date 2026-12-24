import { useEffect, useMemo, useRef, useState } from "react";
import { Link, useParams } from "react-router-dom";
import {
    FiAlertCircle,
    FiCalendar,
    FiCheckCircle,
    FiClock,
    FiExternalLink,
    FiGlobe,
    FiImage,
    FiMail,
    FiMapPin,
    FiMessageCircle,
    FiNavigation,
    FiPhone,
    FiX
} from "react-icons/fi";
import {
    getBusinessTypeConfig,
    normalizeBusinessType,
    resolveProfileModules
} from "../../config/businessModules";
import { resolveMediaUrl } from "../../services/galleryService";
import {
    createPublicBooking,
    getPublicBio,
    getPublicPublishedPage,
    getPublicSlots,
    getPublicWebsiteOverview
} from "../../services/publicService";
import { useViewportDevice } from "../website/renderer/useViewportDevice";
import WebsiteRenderer from "../website/renderer/WebsiteRenderer";
import PublicMenuCatalogBlock from "./PublicMenuCatalogBlock";
import PublicTableReservationWidget from "./PublicTableReservationWidget";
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

const buildGoogleMapsUrl = (address) => {
    if (typeof address !== "string" || !address.trim()) return "";
    return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(address.trim())}`;
};

const isSafeHttpUrl = (value) => {
    if (typeof value !== "string" || !value.trim()) return false;
    try {
        const parsed = new URL(value.trim());
        return parsed.protocol === "http:" || parsed.protocol === "https:";
    } catch {
        return false;
    }
};

function PublicBioPage({ initialOverrides = null }) {
    const params = useParams();
    const slug = initialOverrides?.slug ?? params.slug;
    const viewportDevice = useViewportDevice("desktop");

    const [bioData, setBioData] = useState(initialOverrides?.bioData ?? null);
    const [publishedSitePages, setPublishedSitePages] = useState(initialOverrides?.publishedSitePages ?? []);
    const [publishedBioPage, setPublishedBioPage] = useState(initialOverrides?.publishedBioPage ?? null);
    const [isLoading, setIsLoading] = useState(initialOverrides?.isLoading ?? !initialOverrides?.bioData);
    const [loadError, setLoadError] = useState(initialOverrides?.loadError ?? "");
    const [failedAvatarSrc, setFailedAvatarSrc] = useState("");
    const [failedCoverSrc, setFailedCoverSrc] = useState("");
    const [failedGalleryIds, setFailedGalleryIds] = useState({});
    const [lightboxItem, setLightboxItem] = useState(null);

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

    const primaryActionRef = useRef(null);

    useEffect(() => {
        if (initialOverrides?.skipFetch || !slug) return undefined;
        const controller = new AbortController();

        const load = async () => {
            setIsLoading(true);
            setLoadError("");
            setBioData(null);
            setPublishedSitePages([]);
            setPublishedBioPage(null);
            setSelectedService(null);
            setConfirmedBooking(null);
            setLightboxItem(null);
            try {
                const [bioOutcome, overviewOutcome] = await Promise.allSettled([
                    getPublicBio(slug, controller.signal),
                    getPublicWebsiteOverview(slug, controller.signal)
                ]);

                if (controller.signal.aborted) return;

                if (bioOutcome.status === "rejected") {
                    const err = bioOutcome.reason;
                    if (err?.name === "CanceledError" || err?.code === "ERR_CANCELED") {
                        return;
                    }
                    setLoadError(err?.response?.data?.message || "Không tìm thấy trang Bio này.");
                    return;
                }

                const data = bioOutcome.value?.data;
                setBioData(data);
                if (data?.profile?.shopName && typeof document !== "undefined") {
                    document.title = `${data.profile.shopName} | LongBio`;
                }

                if (overviewOutcome.status === "fulfilled") {
                    const sitePages = overviewOutcome.value?.data?.pages || [];
                    setPublishedSitePages(sitePages);
                    const homeBio = sitePages.find((p) => p.pageType === "bio" || p.isHome);
                    if (homeBio?.slug) {
                        try {
                            const pageRes = await getPublicPublishedPage(slug, homeBio.slug, controller.signal);
                            if (!controller.signal.aborted) {
                                setPublishedBioPage(pageRes?.data || null);
                            }
                        } catch {
                            if (!controller.signal.aborted) {
                                setPublishedBioPage(null);
                            }
                        }
                    } else {
                        setPublishedBioPage(null);
                    }
                }
            } finally {
                if (!controller.signal.aborted) {
                    setIsLoading(false);
                }
            }
        };

        load();
        return () => controller.abort();
    }, [slug, initialOverrides?.skipFetch]);

    useEffect(() => {
        if (!lightboxItem) return undefined;
        const onKeyDown = (e) => {
            if (e.key === "Escape") {
                setLightboxItem(null);
            }
        };
        window.addEventListener("keydown", onKeyDown);
        return () => window.removeEventListener("keydown", onKeyDown);
    }, [lightboxItem]);

    useEffect(() => {
        const currentServiceId = selectedService?.id;
        if (!currentServiceId || !bookingDate || !slug || initialOverrides?.skipFetch) {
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
        }, 120);

        return () => {
            window.clearTimeout(timerId);
            controller.abort();
        };
    }, [slug, selectedService?.id, bookingDate, slotsReloadNonce, initialOverrides?.skipFetch]);

    const handleSelectService = (svc) => {
        setSelectedService(svc);
        setSlotsInfo({ isDayOff: false, availableSlots: [] });
        setSlotsError("");
        setSelectedSlot("");
        setSubmitError("");
        setConfirmedBooking(null);
    };

    const handleDateChange = (nextDate) => {
        setBookingDate(nextDate);
        setSlotsInfo({ isDayOff: false, availableSlots: [] });
        setSlotsError("");
        setSelectedSlot("");
        setSubmitError("");
    };

    const handleBookingSubmit = async (e) => {
        e.preventDefault();
        if (isSubmitting || !selectedService) return;

        if (!selectedSlot) {
            setSubmitError("Vui lòng chọn khung giờ hẹn.");
            return;
        }
        if (!customerName.trim()) {
            setSubmitError("Vui lòng nhập họ tên của bạn.");
            return;
        }
        if (!customerPhone.trim()) {
            setSubmitError("Vui lòng nhập số điện thoại liên hệ.");
            return;
        }

        setIsSubmitting(true);
        setSubmitError("");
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
            setSubmitError(
                error.response?.data?.message || "Không thể đặt lịch lúc này. Vui lòng thử lại."
            );
        } finally {
            setIsSubmitting(false);
        }
    };

    const resolvedContext = useMemo(() => {
        if (!bioData?.profile) {
            return { businessType: "spa_salon", enabledModules: ["service_booking"] };
        }
        const rawBt = bioData.businessType ?? bioData.profile.businessType;
        const businessType = normalizeBusinessType(rawBt);
        const rawModules = bioData.enabledModules ?? bioData.profile.enabledModules;
        const enabledModules = resolveProfileModules({
            businessType,
            enabledModules: Array.isArray(rawModules) ? rawModules : undefined
        });
        return { businessType, enabledModules };
    }, [bioData]);

    if (isLoading) {
        return (
            <div className="pub-page" aria-busy="true">
                <main className="pub-container">
                    <section className="pub-card pub-skeleton-card">
                        <div className="pub-skeleton pub-skeleton--banner" />
                        <div className="pub-skeleton-body">
                            <div className="pub-skeleton pub-skeleton--title" />
                            <div className="pub-skeleton pub-skeleton--line" />
                            <div className="pub-skeleton pub-skeleton--line pub-skeleton--short" />
                        </div>
                    </section>
                    <section className="pub-card pub-section-card">
                        <div className="pub-skeleton pub-skeleton--title" />
                        <div className="pub-skeleton pub-skeleton--block" />
                    </section>
                </main>
            </div>
        );
    }

    if (loadError || !bioData?.profile) {
        return (
            <div className="pub-page">
                <div className="pub-card pub-center-msg" role="alert">
                    <FiAlertCircle size={40} color="#dc2626" />
                    <h2>Không tìm thấy trang</h2>
                    <p>{loadError || "Liên kết không hợp lệ hoặc cửa hàng tạm ngưng hoạt động."}</p>
                </div>
            </div>
        );
    }

    const {
        profile,
        services = [],
        availabilities = [],
        menu = null,
        reservationOptions = null,
        gallery = []
    } = bioData;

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
                        menu: menu || null,
                        assetsMap: publishedBioPage.assetsMap || {}
                    }}
                />
            </main>
        );
    }

    const { businessType, enabledModules } = resolvedContext;
    const btConfig = getBusinessTypeConfig(businessType);
    const hasServiceBooking = enabledModules.includes("service_booking");
    const hasMenuCatalog = enabledModules.includes("menu_catalog");
    const hasTableReservation = enabledModules.includes("table_reservation");

    const palette = THEME_PALETTES[profile.themeColor] || THEME_PALETTES.pink;
    const initial = profile.shopName.trim().charAt(0).toUpperCase();
    const avatarSrc = resolveMediaUrl(profile.avatarUrl);
    const coverSrc = resolveMediaUrl(profile.coverImageUrl);
    const showAvatar = Boolean(avatarSrc) && failedAvatarSrc !== avatarSrc;
    const showCover = Boolean(coverSrc) && failedCoverSrc !== coverSrc;
    const todayInVn = getTodayInHoChiMinh();
    const todayDayOfWeek = getDayOfWeekFromDateStr(todayInVn);
    const mapsUrl = buildGoogleMapsUrl(profile.address);

    const activeGallery = (Array.isArray(gallery) ? gallery : [])
        .filter((item) => item && item.isActive !== false && item.imageUrl)
        .slice()
        .sort((a, b) => Number(a.displayOrder ?? 0) - Number(b.displayOrder ?? 0));

    const socialLinks = [
        isSafeHttpUrl(profile.zaloUrl)
            ? { key: "zalo", label: "Zalo", href: profile.zaloUrl.trim(), icon: FiMessageCircle }
            : null,
        isSafeHttpUrl(profile.facebookUrl)
            ? { key: "facebook", label: "Facebook", href: profile.facebookUrl.trim(), icon: FiGlobe }
            : null,
        isSafeHttpUrl(profile.instagramUrl)
            ? { key: "instagram", label: "Instagram", href: profile.instagramUrl.trim(), icon: FiGlobe }
            : null,
        isSafeHttpUrl(profile.tiktokUrl)
            ? { key: "tiktok", label: "TikTok", href: profile.tiktokUrl.trim(), icon: FiGlobe }
            : null,
        isSafeHttpUrl(profile.websiteUrl)
            ? { key: "website", label: "Website", href: profile.websiteUrl.trim(), icon: FiGlobe }
            : null
    ].filter(Boolean);

    const selectedDayOfWeek = getDayOfWeekFromDateStr(bookingDate);
    const selectedDayAvailability =
        selectedDayOfWeek !== null
            ? availabilities.find((a) => Number(a.dayOfWeek) === selectedDayOfWeek)
            : null;
    const isAvailabilityUnconfigured =
        Boolean(bookingDate) && (availabilities.length === 0 || !selectedDayAvailability);

    const primaryCtaLabel = hasServiceBooking
        ? "Đặt lịch ngay"
        : hasTableReservation
            ? "Đặt bàn ngay"
            : hasMenuCatalog
                ? "Xem thực đơn"
                : null;

    const scrollToPrimaryAction = () => {
        if (primaryActionRef.current && typeof primaryActionRef.current.scrollIntoView === "function") {
            const prefersReduced =
                typeof window !== "undefined" &&
                typeof window.matchMedia === "function" &&
                window.matchMedia("(prefers-reduced-motion: reduce)").matches;
            primaryActionRef.current.scrollIntoView({
                behavior: prefersReduced ? "auto" : "smooth",
                block: "start"
            });
        }
    };

    return (
        <div
            className="pub-page"
            style={{ "--pub-accent": palette.accent, "--pub-soft": palette.soft, "--pub-text": palette.text }}
        >
            <main className="pub-container">
                {/* Brand Hero */}
                <section className="pub-card pub-hero-card">
                    <div
                        className={`pub-banner ${showCover ? "has-cover" : ""}`}
                        style={{ background: palette.grad }}
                    >
                        {showCover && (
                            <img
                                src={coverSrc}
                                alt={`Ảnh bìa ${profile.shopName}`}
                                className="pub-banner__cover"
                                onError={() => setFailedCoverSrc(coverSrc)}
                            />
                        )}
                        <span className="pub-bt-badge">{btConfig.label}</span>
                        <div className="pub-avatar">
                            {showAvatar ? (
                                <img
                                    src={avatarSrc}
                                    alt={profile.shopName}
                                    onError={() => setFailedAvatarSrc(avatarSrc)}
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
                            {profile.phone && (
                                <a className="pub-contact-chip pub-contact-chip--cta" href={`tel:${profile.phone}`}>
                                    <FiPhone /> Gọi {profile.phone}
                                </a>
                            )}
                            {profile.publicEmail && (
                                <a className="pub-contact-chip" href={`mailto:${profile.publicEmail}`}>
                                    <FiMail /> {profile.publicEmail}
                                </a>
                            )}
                            {socialLinks.map((link) => {
                                const Icon = link.icon;
                                return (
                                    <a
                                        key={link.key}
                                        className="pub-contact-chip"
                                        href={link.href}
                                        target="_blank"
                                        rel="noopener noreferrer"
                                    >
                                        <Icon /> {link.label} <FiExternalLink size={11} />
                                    </a>
                                );
                            })}
                            {mapsUrl && (
                                <a className="pub-contact-chip" href={mapsUrl} target="_blank" rel="noopener noreferrer">
                                    <FiNavigation /> Chỉ đường
                                </a>
                            )}
                        </div>

                        {profile.address && (
                            <div className="pub-address-line">
                                <FiMapPin />
                                <span>{profile.address}</span>
                            </div>
                        )}

                        {primaryCtaLabel && (
                            <div className="pub-hero-cta-wrap">
                                <button type="button" className="pub-primary-btn" onClick={scrollToPrimaryAction}>
                                    {primaryCtaLabel}
                                </button>
                            </div>
                        )}
                    </div>
                </section>

                <div ref={primaryActionRef}>
                    {/* Module: service_booking (Spa / Salon) */}
                    {hasServiceBooking && (
                        confirmedBooking ? (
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
                                <section className="pub-card pub-section-card">
                                    <h2 className="pub-section-title">Dịch vụ &amp; Đặt lịch</h2>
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
                                                        {svc.imageUrl && (
                                                            <img
                                                                src={resolveMediaUrl(svc.imageUrl)}
                                                                alt={svc.name}
                                                                className="pub-service-item__thumb"
                                                                loading="lazy"
                                                            />
                                                        )}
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

                                {selectedService && (
                                    <section className="pub-card pub-section-card" style={{ marginTop: "16px" }}>
                                        <h2 className="pub-section-title">Chọn ngày &amp; khung giờ</h2>

                                        <div className="pub-date-field">
                                            <label htmlFor="pub-date">
                                                <FiCalendar /> Ngày hẹn
                                            </label>
                                            <input
                                                id="pub-date"
                                                name="bookingDate"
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
                                            <h3 className="pub-sub-title">Thông tin khách hàng</h3>

                                            {submitError && (
                                                <div className="pub-alert-err" role="alert">
                                                    <FiAlertCircle />
                                                    <span>{submitError}</span>
                                                </div>
                                            )}

                                            <label htmlFor="pub-customer-name" className="pub-sr-only">Họ và tên *</label>
                                            <input
                                                id="pub-customer-name"
                                                name="customerName"
                                                type="text"
                                                autoComplete="name"
                                                placeholder="Họ và tên *"
                                                value={customerName}
                                                onChange={(e) => setCustomerName(e.target.value)}
                                                disabled={isSubmitting}
                                            />
                                            <label htmlFor="pub-customer-phone" className="pub-sr-only">Số điện thoại *</label>
                                            <input
                                                id="pub-customer-phone"
                                                name="customerPhone"
                                                type="tel"
                                                autoComplete="tel"
                                                placeholder="Số điện thoại *"
                                                value={customerPhone}
                                                onChange={(e) => setCustomerPhone(e.target.value)}
                                                disabled={isSubmitting}
                                            />
                                            <label htmlFor="pub-customer-note" className="pub-sr-only">Ghi chú cho tiệm</label>
                                            <textarea
                                                id="pub-customer-note"
                                                name="customerNote"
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
                            </>
                        )
                    )}

                    {/* Module: menu_catalog (Restaurant / Cafe) */}
                    {hasMenuCatalog && (
                        <section className="pub-card pub-section-card" style={{ marginTop: hasServiceBooking ? "16px" : "0" }}>
                            <PublicMenuCatalogBlock
                                slug={profile.slug}
                                title="Thực đơn"
                                initialOverrides={{
                                    skipFetch: true,
                                    menuData: menu || { categories: [], items: [] }
                                }}
                            />
                        </section>
                    )}

                    {/* Module: table_reservation (Restaurant / Cafe) */}
                    {hasTableReservation && (
                        <section className="pub-card pub-section-card" style={{ marginTop: "16px" }}>
                            <PublicTableReservationWidget
                                slug={profile.slug}
                                title="Đặt bàn trực tuyến"
                                initialOverrides={
                                    initialOverrides?.skipFetch
                                        ? {
                                            skipFetch: true,
                                            options: {
                                                profile,
                                                settings: reservationOptions?.settings,
                                                areas: reservationOptions?.areas || [],
                                                availabilities
                                            }
                                        }
                                        : null
                                }
                            />
                        </section>
                    )}
                </div>

                {/* Gallery / Portfolio */}
                {activeGallery.length > 0 && (
                    <section className="pub-card pub-section-card pub-gallery-section" aria-label="Thư viện hình ảnh">
                        <h2 className="pub-section-title">Thư viện hình ảnh</h2>
                        <div className="pub-gallery-grid">
                            {activeGallery.map((item, idx) => {
                                const src = resolveMediaUrl(item.imageUrl);
                                const isBroken = Boolean(failedGalleryIds[item.id]);
                                return (
                                    <button
                                        key={item.id || `gal_${idx}`}
                                        type="button"
                                        className="pub-gallery-item"
                                        onClick={() => {
                                            if (!isBroken && src) {
                                                setLightboxItem({ ...item, resolvedSrc: src });
                                            }
                                        }}
                                        aria-label={item.caption ? `Xem ảnh: ${item.caption}` : `Xem ảnh ${idx + 1}`}
                                    >
                                        <div className="pub-gallery-item__media">
                                            {src && !isBroken ? (
                                                <img
                                                    src={src}
                                                    alt={item.caption || `${profile.shopName} - ảnh ${idx + 1}`}
                                                    loading="lazy"
                                                    onError={() =>
                                                        setFailedGalleryIds((prev) => ({
                                                            ...prev,
                                                            [item.id]: true
                                                        }))
                                                    }
                                                />
                                            ) : (
                                                <div className="pub-gallery-item__fallback">
                                                    <FiImage size={22} />
                                                </div>
                                            )}
                                        </div>
                                        {item.caption && (
                                            <span className="pub-gallery-item__caption">{item.caption}</span>
                                        )}
                                    </button>
                                );
                            })}
                        </div>
                    </section>
                )}

                {/* Weekly Hours */}
                {availabilities.length > 0 && (
                    <section className="pub-card pub-section-card">
                        <h2 className="pub-section-title">Giờ hoạt động</h2>
                        <div className="pub-hours-list">
                            {[1, 2, 3, 4, 5, 6, 0].map((d) => {
                                const item = availabilities.find((a) => Number(a.dayOfWeek) === d);
                                if (!item) return null;
                                const isToday = todayDayOfWeek === d;
                                return (
                                    <div key={d} className={`pub-hours-row ${isToday ? "is-today" : ""}`}>
                                        <span>
                                            {DAY_NAMES[d]}
                                            {isToday && <span className="pub-today-tag">Hôm nay</span>}
                                        </span>
                                        <span className={item.isDayOff ? "pub-hours-off" : ""}>
                                            {item.isDayOff ? "Nghỉ" : `${item.startTime} – ${item.endTime}`}
                                        </span>
                                    </div>
                                );
                            })}
                        </div>
                    </section>
                )}

                <footer className="pub-footer">Powered by LongBio</footer>
            </main>

            {lightboxItem && (
                <div
                    className="pub-lightbox-backdrop"
                    role="dialog"
                    aria-modal="true"
                    aria-label="Xem ảnh phóng to"
                    onClick={() => setLightboxItem(null)}
                >
                    <div className="pub-lightbox-card" onClick={(e) => e.stopPropagation()}>
                        <button
                            type="button"
                            className="pub-lightbox-close"
                            onClick={() => setLightboxItem(null)}
                            aria-label="Đóng"
                        >
                            <FiX />
                        </button>
                        <img
                            src={lightboxItem.resolvedSrc}
                            alt={lightboxItem.caption || "Ảnh chi tiết"}
                            className="pub-lightbox-img"
                        />
                        {lightboxItem.caption && (
                            <p className="pub-lightbox-caption">{lightboxItem.caption}</p>
                        )}
                    </div>
                </div>
            )}
        </div>
    );
}

export default PublicBioPage;
