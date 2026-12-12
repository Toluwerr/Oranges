export declare const defaultTokens: Readonly<{
    color: Readonly<{
        background: "#F5EFE4";
        surface: "#FBF6ED";
        surfaceInset: "#EAE1D3";
        border: "#DED5C7";
        borderStrong: "#887460";
        text: "#362D24";
        textSecondary: "#675848";
        accent: "#A84F20";
        accentText: "#97421D";
        onAccent: "#FFF7EC";
        danger: "#9D352C";
        transparent: "transparent";
    }>;
    state: Readonly<{
        hoverSurface: "#EEE4D5";
        pressedSurface: "#E4D5C1";
        hoverAccent: "#96441B";
        pressedAccent: "#803916";
        selectedSurface: "#F0DCC6";
        selectedText: "#833D1A";
        disabledSurface: "#EAE1D3";
        disabledText: "#8D8073";
        invalidSurface: "#F7E4DD";
        invalidBorder: "#9D352C";
        invalidText: "#9D352C";
        focusRing: "#A84F20";
        focusWidth: "2px";
        focusOffset: "2px";
    }>;
    typography: Readonly<{
        fontFamily: "\"DM Sans\", system-ui, sans-serif";
        sizeXs: "12px";
        sizeSm: "13px";
        sizeMd: "14px";
        sizeLg: "16px";
        sizeXl: "20px";
        size2xl: "26px";
        weightRegular: "400";
        weightMedium: "500";
        weightSemibold: "600";
        lineHeightTight: "1.25";
        lineHeightNormal: "1.5";
        lineHeightRelaxed: "1.65";
    }>;
    space: Readonly<{
        none: "0px";
        xs: "4px";
        sm: "8px";
        md: "12px";
        lg: "16px";
        xl: "24px";
        "2xl": "32px";
        "3xl": "48px";
    }>;
    size: Readonly<{
        controlSm: "28px";
        controlMd: "36px";
        controlLg: "44px";
        iconSm: "14px";
        iconMd: "16px";
        iconLg: "20px";
    }>;
    radius: Readonly<{
        none: "0px";
        sm: "5px";
        md: "8px";
        lg: "12px";
        xl: "16px";
        full: "9999px";
    }>;
    elevation: Readonly<{
        none: "none";
        low: "0 1px 2px rgb(54 45 36 / 0.07)";
        medium: "0 4px 12px rgb(54 45 36 / 0.10)";
        high: "0 12px 32px rgb(54 45 36 / 0.14)";
    }>;
}>;
export type ThemeTokens = {
    readonly [Group in keyof typeof defaultTokens]: {
        readonly [Name in keyof (typeof defaultTokens)[Group]]: string;
    };
};
