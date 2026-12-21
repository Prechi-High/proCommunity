# Noir Solo GLB hook

The production shelf renderer is ready to consume a prebuilt GLB through `VITE_UNMASK_NOIR_SOLO_GLB_URL`.

When the Meshy GLB is available, set that public URL and replace the lightweight fixture without changing shelf state, slots, lighting, or product interaction.

Until then the app intentionally uses a tiny structural Noir Solo fallback so Android is not burdened by a heavy runtime-generated scene.
