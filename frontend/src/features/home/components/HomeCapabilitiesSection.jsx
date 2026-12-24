import { useState } from "react";
import { FiCalendar, FiCheck, FiCoffee, FiImage, FiMapPin, FiTag } from "react-icons/fi";

const CAPABILITY_PILLS = [
    { icon: FiImage, label: "Giới thiệu thương hiệu & Thư viện ảnh" },
    { icon: FiTag, label: "Dịch vụ & Bảng giá" },
    { icon: FiCoffee, label: "Menu & Thông tin món ăn" },
    { icon: FiMapPin, label: "Thông tin liên hệ & Bản đồ" },
    { icon: FiCalendar, label: "Đặt lịch dịch vụ & Đặt bàn riêng biệt" }
];

const BOOKING_SLOTS = ["10:00", "14:30", "17:00"];
const PARTY_SIZES = ["2 người", "4 người", "6 người"];

function HomeCapabilitiesSection() {
    const [selectedSlot, setSelectedSlot] = useState("");
    const [bookingMsg, setBookingMsg] = useState("");
    const [selectedParty, setSelectedParty] = useState("");
    const [reservationMsg, setReservationMsg] = useState("");

    const handleDemoBooking = () => {
        if (!selectedSlot) {
            setBookingMsg("Hãy chọn một khung giờ phía trên trước.");
            return;
        }
        setBookingMsg(`✓ Đã nhận yêu cầu đặt lịch lúc ${selectedSlot} (mô phỏng frontend, không gửi DB).`);
    };

    const handleDemoReservation = () => {
        if (!selectedParty) {
            setReservationMsg("Hãy chọn số lượng khách phía trên trước.");
            return;
        }
        setReservationMsg(`✓ Đã nhận yêu cầu đặt bàn cho ${selectedParty} (mô phỏng frontend, không gửi DB).`);
    };

    return (
        <section className="lb-home-section">
            <div className="lb-home-container">
                <h2 className="lb-home-h2">Mọi thứ bạn cần để đón khách.</h2>
                <p className="lb-home-lead">
                    Thư viện ảnh, menu, dịch vụ, bảng giá, liên hệ đầy đủ. Đặc biệt,{" "}
                    <strong className="lb-home-lead__strong">Đặt lịch dịch vụ</strong> và{" "}
                    <strong className="lb-home-lead__strong">Đặt bàn nhà hàng</strong> là hai luồng
                    nghiệp vụ hoàn toàn riêng biệt. Bấm thử bên dưới (mô phỏng):
                </p>

                <div className="lb-home-cap-pills">
                    {CAPABILITY_PILLS.map((cap) => {
                        const Icon = cap.icon;
                        return (
                            <span key={cap.label} className="lb-home-cap-pill">
                                <Icon size={14} /> {cap.label}
                            </span>
                        );
                    })}
                </div>

                <div className="lb-home-cap-grid">
                    {/* Flow 1: Service Booking */}
                    <div className="lb-home-panel">
                        <span className="lb-home-panel__tag">Luồng 1 · Spa / Salon / Cá nhân</span>
                        <h3>Đặt lịch dịch vụ</h3>
                        <p className="lb-home-panel__desc">
                            Gội đầu dưỡng sinh · 60 phút · 250.000đ
                        </p>
                        <div className="lb-home-opt-row">
                            {BOOKING_SLOTS.map((slot) => (
                                <button
                                    key={slot}
                                    type="button"
                                    className={`lb-home-opt ${selectedSlot === slot ? "is-selected" : ""}`}
                                    aria-pressed={selectedSlot === slot}
                                    onClick={() => {
                                        setSelectedSlot(slot);
                                        setBookingMsg("");
                                    }}
                                >
                                    {slot}
                                </button>
                            ))}
                        </div>
                        <div className="lb-home-row">
                            <button
                                type="button"
                                className="lb-home-btn lb-home-btn--primary"
                                onClick={handleDemoBooking}
                            >
                                Gửi yêu cầu đặt lịch
                            </button>
                        </div>
                        {bookingMsg && (
                            <p className="lb-home-status" role="status">
                                <FiCheck size={14} /> {bookingMsg}
                            </p>
                        )}
                    </div>

                    {/* Flow 2: Menu & Table Reservation */}
                    <div className="lb-home-panel">
                        <span className="lb-home-panel__tag">Luồng 2 · Nhà hàng / Café</span>
                        <h3>Xem menu và đặt bàn</h3>
                        <details className="lb-home-menu-detail">
                            <summary>
                                <span>Cá kho tộ niêu đất</span>
                                <b>145.000đ</b>
                            </summary>
                            <p>Cá lóc kho niêu đất vị đậm đà, ăn kèm cơm trắng nóng và rau luộc.</p>
                        </details>
                        <p className="lb-home-panel__desc" style={{ marginTop: "14px" }}>
                            Đặt bàn cho:
                        </p>
                        <div className="lb-home-opt-row">
                            {PARTY_SIZES.map((size) => (
                                <button
                                    key={size}
                                    type="button"
                                    className={`lb-home-opt ${selectedParty === size ? "is-selected" : ""}`}
                                    aria-pressed={selectedParty === size}
                                    onClick={() => {
                                        setSelectedParty(size);
                                        setReservationMsg("");
                                    }}
                                >
                                    {size}
                                </button>
                            ))}
                        </div>
                        <div className="lb-home-row">
                            <button
                                type="button"
                                className="lb-home-btn lb-home-btn--primary"
                                onClick={handleDemoReservation}
                            >
                                Gửi yêu cầu đặt bàn
                            </button>
                        </div>
                        {reservationMsg && (
                            <p className="lb-home-status" role="status">
                                <FiCheck size={14} /> {reservationMsg}
                            </p>
                        )}
                    </div>
                </div>
            </div>
        </section>
    );
}

export default HomeCapabilitiesSection;
