import { FiLayout } from "react-icons/fi";

function EmptyCanvas({ mode = "builder" }) {
    return (
        <div className="wb-empty-canvas">
            <div className="wb-empty-canvas__icon">
                <FiLayout />
            </div>
            <h3 className="wb-empty-canvas__title">Trang chưa có nội dung</h3>
            <p className="wb-empty-canvas__desc">
                {mode === "builder"
                    ? "Trang này hiện chưa có Section hoặc Component nào trong DraftJson. Tính năng kéo thả & thêm khối sẽ được kích hoạt ở Phase 13."
                    : "Trang này hiện chưa có nội dung để hiển thị."}
            </p>
        </div>
    );
}

export default EmptyCanvas;
