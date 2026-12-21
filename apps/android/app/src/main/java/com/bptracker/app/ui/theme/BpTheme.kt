package com.bptracker.app.ui.theme

import androidx.compose.foundation.isSystemInDarkTheme
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Typography
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.unit.TextUnitType
import androidx.compose.ui.unit.sp
import androidx.compose.runtime.Composable
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.runtime.Immutable
import androidx.compose.runtime.ReadOnlyComposable
import androidx.compose.runtime.staticCompositionLocalOf
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.LocalDensity
import androidx.compose.ui.text.font.Font
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.Density
import androidx.compose.ui.unit.dp
import com.bptracker.app.R

/** Documented elderly-UX exception in CLAUDE.md: 60dp minimum touch target. */
val MinTouchTarget = 60.dp

val GeistFontFamily = FontFamily(
    Font(R.font.geist_regular, FontWeight.Normal),
    Font(R.font.geist_medium, FontWeight.Medium),
    Font(R.font.geist_semibold, FontWeight.SemiBold),
    Font(R.font.geist_bold, FontWeight.Bold),
)

enum class ThemeMode(val label: String) {
    Dark("Dark"),
    Light("Light"),
    System("System"),
}

enum class TextSizeMode(val label: String, val scaleFactor: Float) {
    Normal("Normal", 1.0f),
    Large("Large", 1.22f),
}

/** BP chart series colors matched to the Onyx dashboard palette (WCAG AA >= 4.5:1). */
@Immutable
data class BpSeriesColors(
    val systolic: Color,
    val diastolic: Color,
    val pulse: Color,
)

private val DarkBpSeriesColors = BpSeriesColors(
    systolic = Color(0xFF6EA8FF),
    diastolic = Color(0xFF4FC9B8),
    pulse = Color(0xFFFF7AA8),
)

private val LightBpSeriesColors = BpSeriesColors(
    systolic = Color(0xFF1565C0),
    diastolic = Color(0xFF00756A),
    pulse = Color(0xFFC2185B),
)

/** Deep Teal (#0F766E) accent tokens with WCAG AA contrast in both dark and light modes. */
private fun OnyxColors.withDeepTealAccent(dark: Boolean): OnyxColors =
    if (dark) {
        copy(
            accent = Color(0xFF0F766E),
            accentBright = Color(0xFF2DD4BF),
            accentFill = Color(0xFF0F766E),
            onAccent = Color(0xFFFFFFFF),
            accentDim = Color(0x330F766E),
            accentGlow = Color(0x520F766E),
            focusRing = Color(0xFF2DD4BF),
        )
    } else {
        copy(
            accent = Color(0xFF0F766E),
            accentBright = Color(0xFF0D655E),
            accentFill = Color(0xFF0F766E),
            onAccent = Color(0xFFFFFFFF),
            accentDim = Color(0x1A0F766E),
            accentGlow = Color(0x3D0F766E),
            focusRing = Color(0xFF0F766E),
        )
    }

val LocalBpSeriesColors = staticCompositionLocalOf { DarkBpSeriesColors }
val LocalIsDarkTheme = staticCompositionLocalOf { true }

object BpThemeExtras {
    val series: BpSeriesColors
        @Composable @ReadOnlyComposable get() = LocalBpSeriesColors.current
    val isDark: Boolean
        @Composable @ReadOnlyComposable get() = LocalIsDarkTheme.current
}

/**
 * Wraps OnyxTheme with BP Tracker's Deep Teal (#0F766E) accent, bundled Geist, and
 * elderly-friendly Normal/Large text scaling that respects Android's system
 * `fontScale` (never cancels OS accessibility font scaling).
 */
@Composable
fun BpTrackerTheme(
    themeMode: ThemeMode = ThemeMode.Dark,
    textSizeMode: TextSizeMode = TextSizeMode.Normal,
    content: @Composable () -> Unit,
) {
    val dark = when (themeMode) {
        ThemeMode.Dark -> true
        ThemeMode.Light -> false
        ThemeMode.System -> isSystemInDarkTheme()
    }
    val currentDensity = LocalDensity.current
    // Respect OS fontScale and apply in-app Normal/Large on top, capped at 2.0x to avoid clipping.
    val effectiveFontScale = (currentDensity.fontScale * textSizeMode.scaleFactor).coerceAtMost(2.0f)
    val scaledDensity = Density(density = currentDensity.density, fontScale = effectiveFontScale)
    val colors = (if (dark) OnyxDarkColors else OnyxLightColors).withDeepTealAccent(dark)
    val baseType = onyxTypography(GeistFontFamily)
    val safeTypography = Typography(
        displayLarge = baseType.displayLarge.withSpLineHeight(),
        displayMedium = baseType.displayMedium.withSpLineHeight(),
        displaySmall = baseType.displaySmall.withSpLineHeight(),
        headlineLarge = baseType.headlineLarge.withSpLineHeight(),
        headlineMedium = baseType.headlineMedium.withSpLineHeight(),
        headlineSmall = baseType.headlineSmall.withSpLineHeight(),
        titleLarge = baseType.titleLarge.withSpLineHeight(),
        titleMedium = baseType.titleMedium.withSpLineHeight(),
        titleSmall = baseType.titleSmall.withSpLineHeight(),
        bodyLarge = baseType.bodyLarge.withSpLineHeight(),
        bodyMedium = baseType.bodyMedium.withSpLineHeight(),
        bodySmall = OnyxType.caption.copy(fontFamily = GeistFontFamily).withSpLineHeight(),
        labelLarge = baseType.labelLarge.withSpLineHeight(),
        labelMedium = baseType.labelMedium.withSpLineHeight(),
        labelSmall = baseType.labelSmall.withSpLineHeight(),
    )

    CompositionLocalProvider(
        LocalDensity provides scaledDensity,
        LocalBpSeriesColors provides if (dark) DarkBpSeriesColors else LightBpSeriesColors,
        LocalIsDarkTheme provides dark,
        LocalOnyx provides colors,
    ) {
        MaterialTheme(
            colorScheme = colors.toColorScheme(dark),
            typography = safeTypography,
            shapes = OnyxShapes,
            content = content,
        )
    }
}

/**
 * Material 3 OutlinedTextField animates (lerps) labels between `bodyLarge` and `bodySmall`;
 * Compose throws if one lineHeight is Em and the other is Sp. Converting Em -> Sp preserves
 * identical line-heights while preventing lerp crashes.
 */
private fun TextStyle.withSpLineHeight(): TextStyle =
    if (lineHeight.type == TextUnitType.Em && fontSize.type == TextUnitType.Sp) {
        copy(lineHeight = (fontSize.value * lineHeight.value).sp)
    } else {
        this
    }
