import { useId } from "react";

// Kleine vlag bij een taal. Als SVG en niet als emoji: Windows toont emojivlaggen als
// losse letters ("NL", "GB"). Engels krijgt de Britse vlag. Een taal zonder vlag hier
// krijgt een neutraal labeltje met de taalcode.
const Flag = ({ locale, width = 22 }: { locale: string; width?: number }) => {
    const clipId = useId();
    const height = Math.round((width * 2) / 3);
    const style = {
        display: "block",
        flexShrink: 0,
        borderRadius: 3,
        boxShadow: "0 0 0 1px rgba(0, 0, 0, 0.12)",
    } as const;

    if (locale === "nl") {
        return (
            <svg width={width} height={height} viewBox="0 0 9 6" preserveAspectRatio="none" style={style} aria-hidden="true">
                <rect width="9" height="2" fill="#AE1C28" />
                <rect y="2" width="9" height="2" fill="#FFFFFF" />
                <rect y="4" width="9" height="2" fill="#21468B" />
            </svg>
        );
    }

    if (locale === "en") {
        return (
            <svg width={width} height={height} viewBox="0 0 60 40" preserveAspectRatio="xMidYMid slice" style={style} aria-hidden="true">
                <defs>
                    <clipPath id={clipId}>
                        <path d="M30,20 h30 v20 z v20 h-30 z h-30 v-20 z v-20 h30 z" />
                    </clipPath>
                </defs>
                <rect width="60" height="40" fill="#012169" />
                <path d="M0,0 L60,40 M60,0 L0,40" stroke="#FFFFFF" strokeWidth="8" />
                <path d="M0,0 L60,40 M60,0 L0,40" stroke="#C8102E" strokeWidth="4" clipPath={`url(#${clipId})`} />
                <path d="M30,0 v40 M0,20 h60" stroke="#FFFFFF" strokeWidth="12" />
                <path d="M30,0 v40 M0,20 h60" stroke="#C8102E" strokeWidth="7" />
            </svg>
        );
    }

    return (
        <span
            aria-hidden="true"
            style={{
                ...style,
                width,
                height,
                lineHeight: `${height}px`,
                fontSize: 9,
                fontWeight: 700,
                textAlign: "center",
                textTransform: "uppercase",
                backgroundColor: "var(--color-accent-soft)",
                color: "var(--color-primary)",
            }}
        >
            {locale}
        </span>
    );
};

export default Flag;
