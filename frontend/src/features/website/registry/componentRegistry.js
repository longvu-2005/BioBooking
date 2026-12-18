import {
    FiAlignLeft,
    FiCalendar,
    FiColumns,
    FiDollarSign,
    FiGrid,
    FiImage,
    FiLayers,
    FiMapPin,
    FiMousePointer,
    FiScissors,
    FiShare2,
    FiSquare,
    FiType
} from "react-icons/fi";
import {
    BREAKPOINTS,
    COMPONENT_DEFINITIONS,
    SAFE_LAYOUT_PROPERTIES,
    SAFE_STYLE_PROPERTIES,
    SCHEMA_VERSION
} from "./componentDefinitions";

const ICON_MAP = {
    Heading: FiType,
    Text: FiAlignLeft,
    Image: FiImage,
    Button: FiMousePointer,
    Gallery: FiLayers,
    Columns: FiColumns,
    Grid: FiGrid,
    Services: FiScissors,
    Booking: FiCalendar,
    Pricing: FiDollarSign,
    Contact: FiMapPin,
    SocialLinks: FiShare2,
    Footer: FiSquare
};

export { BREAKPOINTS, SAFE_LAYOUT_PROPERTIES, SAFE_STYLE_PROPERTIES, SCHEMA_VERSION };

export const COMPONENT_REGISTRY = Object.freeze(
    Object.fromEntries(
        Object.entries(COMPONENT_DEFINITIONS).map(([type, def]) => [
            type,
            { ...def, icon: ICON_MAP[type] || FiSquare }
        ])
    )
);

export const COMPONENT_LIST = Object.values(COMPONENT_REGISTRY);

export const getComponentDefinition = (type) => COMPONENT_REGISTRY[type] || null;
