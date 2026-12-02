import { useMemo } from "react";
import { MenuItem, Select } from "@mui/material";
import { AVAILABLE_LOCALES, useLanguage, useT } from "./LanguageProvider";
import Flag from "./Flag";
import { nativeLanguageName } from "./languageName";

const optionStyle = { display: "flex", alignItems: "center", gap: 10 } as const;

const LanguageSelect = ({ variant = "light" }: { variant?: "light" | "dark" }) => {
    const { locale, setLocale } = useLanguage();
    const t = useT();

    const options = useMemo(
        () => AVAILABLE_LOCALES.map((code) => ({ code, label: nativeLanguageName(code) })),
        []
    );

    const color = variant === "light" ? "var(--color-bg)" : "var(--color-text)";

    return (
        <Select
            size="small"
            value={locale}
            onChange={(event) => setLocale(event.target.value)}
            inputProps={{ "aria-label": t("language.label") }}
            renderValue={(code) => (
                <span style={optionStyle}>
                    <Flag locale={code} />
                    {nativeLanguageName(code)}
                </span>
            )}
            sx={{
                color,
                minWidth: 130,
                fontSize: "var(--fs-sm)",
                fontWeight: 600,
                ...(variant === "light"
                    ? {
                        backgroundColor: "transparent",
                        ".MuiOutlinedInput-notchedOutline": { borderColor: color, opacity: 0.6 },
                        "&:hover .MuiOutlinedInput-notchedOutline": { borderColor: color, opacity: 1 },
                    }
                    : {
                        // In de lichte navbar: een rustig, randloos keuzemenu.
                        backgroundColor: "transparent",
                        ".MuiOutlinedInput-notchedOutline": { borderColor: "transparent" },
                        "&:hover": { backgroundColor: "var(--color-accent-soft)" },
                        "&:hover .MuiOutlinedInput-notchedOutline": { borderColor: "transparent" },
                    }),
                ".MuiSvgIcon-root": { color },
            }}
        >
            {options.map((option) => (
                <MenuItem key={option.code} value={option.code} lang={option.code} sx={optionStyle}>
                    <Flag locale={option.code} />
                    {option.label}
                </MenuItem>
            ))}
        </Select>
    );
};

export default LanguageSelect;
