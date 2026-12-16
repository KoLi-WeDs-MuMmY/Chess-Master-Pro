package com.chessmaster.app

/**
 * JNI facade for the Rust engine. The native library is loaded when packaged;
 * otherwise the WebView falls back to the pure-JS engine automatically.
 */
object ChessNative {
    init {
        try {
            System.loadLibrary("chessmaster_engine")
        } catch (ignored: UnsatisfiedLinkError) {
            // Debug builds without the NDK library use the JS engine.
        }
    }

    @JvmStatic
    external fun nativeBestMove(fen: String, depth: Int): String

    @JvmStatic
    external fun nativeEvaluate(fen: String): Int

    fun bestMove(fen: String, depth: Int): String = try {
        nativeBestMove(fen, depth)
    } catch (e: Throwable) {
        ""
    }

    fun evaluate(fen: String): Int = try {
        nativeEvaluate(fen)
    } catch (e: Throwable) {
        0
    }
}
