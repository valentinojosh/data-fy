package com.github.valentinojosh.datafy.demo;

import java.util.Locale;

/** Original geometric illustrations generated from a fixed palette and catalog index. */
final class DemoArtwork {
    static final int COUNT = 24;
    private static final String[][] PALETTES = {
            {"#10354a", "#52a8a1", "#f2c38a"}, {"#35493c", "#9fb477", "#f5e2ab"},
            {"#422f52", "#a27ea5", "#e5b7aa"}, {"#262d45", "#7188a3", "#e4b877"},
            {"#732e37", "#c88566", "#f3cfaa"}, {"#2a5652", "#7cad99", "#e5e1c1"}
    };

    private DemoArtwork() {}

    static String render(int index) {
        var colors = PALETTES[index % PALETTES.length];
        int middle = 47 + index * 13 % 64;
        int angle = -30 + index * 9 % 61;
        return String.format(Locale.ROOT, """
                <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 160 160">
                  <rect width="160" height="160" fill="%s"/>
                  <path d="M0 135 160 36v124H0Z" fill="%s"/>
                  <circle cx="%d" cy="67" r="42" fill="%s"/>
                  <g transform="rotate(%d 80 80)" fill="none" stroke="%s" stroke-width="2">
                    <path d="M19 31h123v98H19z M25 39h111v82H25z M31 47h99v66H31z" opacity=".78"/>
                  </g>
                </svg>
                """, colors[0], colors[1], middle, colors[2], angle, colors[0]);
    }
}
