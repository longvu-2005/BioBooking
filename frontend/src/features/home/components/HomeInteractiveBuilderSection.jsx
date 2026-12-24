import { useState } from "react";
import { FiArrowUp, FiMonitor, FiSmartphone } from "react-icons/fi";

const SWATCHES = [
    { label: "Màu xanh lá thảo mộc", color: "linear-gradient(120deg, #31584b, #7ea892)" },
    { label: "Màu tím LongBio", color: "linear-gradient(120deg, #5b21b6, #8b5cf6)" },
    { label: "Màu đất nung ấm", color: "linear-gradient(120deg, #9a3412, #d97706)" }
];

const INITIAL_BLOCKS = [
    { id: "intro", label: "Giới thiệu" },
    { id: "gallery", label: "Thư viện ảnh" },
    { id: "service", label: "Dịch vụ" }
];

const toSlugPreview = (value) =>
    String(value || "")
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "")
        .replace(/đ/gi, "d")
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/^-|-$/g, "") || "ten-cua-ban";

function HomeInteractiveBuilderSection() {
    const [pageName, setPageName] = useState("An Nhiên Spa");
    const [intro, setIntro] = useState("Thư giãn giữa lòng phố");
    const [serviceLine, setServiceLine] = useState("Gội dưỡng sinh · 250k");
    const [coverBg, setCoverBg] = useState(SWATCHES[0].color);
    const [coverImg, setCoverImg] = useState("");
    const [fontFamily, setFontFamily] = useState("inherit");
    const [blocks, setBlocks] = useState(INITIAL_BLOCKS);
    const [previewMode, setPreviewMode] = useState("mobile");
    const [publishMsg, setPublishMsg] = useState("");

    const handleMoveUp = (index) => {
        if (index <= 0) return;
        setBlocks((prev) => {
            const next = [...prev];
            const [item] = next.splice(index, 1);
            next.splice(index - 1, 0, item);
            return next;
        });
    };

    const handleCoverUpload = (e) => {
        const file = e.target.files?.[0];
        if (!file) return;
        const reader = new FileReader();
        reader.onload = () => {
            if (typeof reader.result === "string") {
                setCoverImg(reader.result);
            }
        };
        reader.readAsDataURL(file);
    };

    return (
        <section id="build" className="lb-home-section">
            <div className="lb-home-container">
                <span className="lb-home-eyebrow">Interactive Demo · Trải nghiệm ngay</span>
                <h2 className="lb-home-h2">Sửa bên trái, Bio đổi ngay bên phải.</h2>
                <p className="lb-home-lead">
                    Thử chỉnh sửa trực tiếp mà không cần biết lập trình. Đây là bản mô phỏng trên
                    trình duyệt — không lưu vào database và không tự xuất bản.
                </p>

                <div className="lb-home-editor">
                    {/* Left: Editor controls */}
                    <div className="lb-home-panel lb-home-editor__controls">
                        <div className="lb-home-field">
                            <label htmlFor="demo-bio-name">Tên trang</label>
                            <input
                                id="demo-bio-name"
                                type="text"
                                value={pageName}
                                onChange={(e) => setPageName(e.target.value)}
                                maxLength={80}
                            />
                        </div>

                        <div className="lb-home-field">
                            <label htmlFor="demo-bio-intro">Lời giới thiệu</label>
                            <input
                                id="demo-bio-intro"
                                type="text"
                                value={intro}
                                onChange={(e) => setIntro(e.target.value)}
                                maxLength={140}
                            />
                        </div>

                        <div className="lb-home-field">
                            <label htmlFor="demo-bio-svc">Dịch vụ và giá</label>
                            <input
                                id="demo-bio-svc"
                                type="text"
                                value={serviceLine}
                                onChange={(e) => setServiceLine(e.target.value)}
                                maxLength={100}
                            />
                        </div>

                        <div className="lb-home-editor__inline">
                            <div className="lb-home-field">
                                <label htmlFor="demo-bio-font">Kiểu hiển thị</label>
                                <select
                                    id="demo-bio-font"
                                    value={fontFamily}
                                    onChange={(e) => setFontFamily(e.target.value)}
                                >
                                    <option value="inherit">Hiện đại (Sans)</option>
                                    <option value="Georgia, serif">Cổ điển (Serif)</option>
                                </select>
                            </div>

                            <div className="lb-home-field">
                                <label htmlFor="demo-bio-cover">Ảnh cover thử</label>
                                <input
                                    id="demo-bio-cover"
                                    type="file"
                                    accept="image/*"
                                    onChange={handleCoverUpload}
                                />
                            </div>
                        </div>

                        <div className="lb-home-field">
                            <span className="lb-home-field__label">Màu ảnh bìa</span>
                            <div className="lb-home-swatches">
                                {SWATCHES.map((sw) => (
                                    <button
                                        key={sw.label}
                                        type="button"
                                        className="lb-home-swatch"
                                        style={{ background: sw.color }}
                                        aria-label={sw.label}
                                        onClick={() => {
                                            setCoverImg("");
                                            setCoverBg(sw.color);
                                        }}
                                    />
                                ))}
                            </div>
                        </div>

                        <div className="lb-home-field">
                            <span className="lb-home-field__label">Thứ tự khối (bấm để đưa lên trên)</span>
                            <div className="lb-home-block-list">
                                {blocks.map((blk, idx) => (
                                    <button
                                        key={blk.id}
                                        type="button"
                                        className="lb-home-block-chip"
                                        onClick={() => handleMoveUp(idx)}
                                        disabled={idx === 0}
                                        title={idx === 0 ? "Đang ở vị trí đầu tiên" : "Đưa khối này lên trên"}
                                    >
                                        <FiArrowUp size={13} />
                                        <span>{blk.label}</span>
                                    </button>
                                ))}
                            </div>
                        </div>

                        <div className="lb-home-row">
                            <button
                                type="button"
                                className="lb-home-btn lb-home-btn--ghost"
                                onClick={() =>
                                    setPreviewMode((prev) => (prev === "mobile" ? "desktop" : "mobile"))
                                }
                            >
                                {previewMode === "mobile" ? <FiMonitor size={15} /> : <FiSmartphone size={15} />}
                                <span>
                                    {previewMode === "mobile" ? "Xem trên máy tính" : "Xem trên điện thoại"}
                                </span>
                            </button>
                            <button
                                type="button"
                                className="lb-home-btn lb-home-btn--primary"
                                onClick={() =>
                                    setPublishMsg(
                                        `Minh họa (chưa đăng thật). Link của bạn sẽ là: longbio.vn/${toSlugPreview(pageName)}`
                                    )
                                }
                            >
                                Xuất bản (minh họa)
                            </button>
                        </div>

                        {publishMsg && (
                            <p className="lb-home-status" role="status">
                                {publishMsg}
                            </p>
                        )}
                    </div>

                    {/* Right: Live Preview */}
                    <div className="lb-home-panel lb-home-editor__preview-wrap">
                        <div className="lb-home-editor__preview-label">
                            Live Preview · {previewMode === "mobile" ? "Mobile" : "Desktop"}
                        </div>
                        <div
                            className={`lb-home-canvas ${previewMode === "desktop" ? "is-desktop" : ""}`}
                            style={{ fontFamily }}
                            aria-live="polite"
                        >
                            <div
                                className="lb-home-canvas__cover"
                                style={{
                                    background: coverImg ? `center/cover url(${coverImg})` : coverBg
                                }}
                            />
                            <div className="lb-home-phone__avatar">
                                {(pageName.trim() || "L").charAt(0).toUpperCase()}
                            </div>
                            <h3 className="lb-home-canvas__title">{pageName.trim() || "Tên thương hiệu"}</h3>
                            <div className="lb-home-canvas__slug">
                                longbio.vn/{toSlugPreview(pageName)}
                            </div>

                            <div className="lb-home-canvas__blocks">
                                {blocks.map((blk) => {
                                    if (blk.id === "intro") {
                                        return (
                                            <p key="intro" className="lb-home-canvas__intro">
                                                {intro}
                                            </p>
                                        );
                                    }
                                    if (blk.id === "gallery") {
                                        return (
                                            <div key="gallery" className="lb-home-phone__gallery" aria-hidden="true">
                                                <i /><i /><i />
                                            </div>
                                        );
                                    }
                                    return (
                                        <div key="service" className="lb-home-phone__item">
                                            <span>{serviceLine || "Dịch vụ mẫu"}</span>
                                            <b>›</b>
                                        </div>
                                    );
                                })}
                            </div>
                        </div>
                    </div>
                </div>
            </div>
        </section>
    );
}

export default HomeInteractiveBuilderSection;
