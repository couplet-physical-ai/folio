import type { CanonicalRefusalGround } from "./canonicalCapabilities.js";
export type CanonicalSectionPropertiesResult = {
    status: "applied";
    version: number;
} | {
    status: "refused";
    ground: CanonicalRefusalGround;
    message: string;
};
