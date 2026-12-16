#include <jni.h>
#include <stdint.h>
#include <stdlib.h>
#include <string.h>

/* Rust C ABI (see rust-engine/src/lib.rs) */
size_t cm_best_move_san(const uint8_t* fen_ptr, size_t fen_len, int depth,
                        uint8_t* out, size_t out_cap);
int cm_evaluate(const uint8_t* fen_ptr, size_t fen_len);

JNIEXPORT jstring JNICALL
Java_com_chessmaster_app_ChessNative_nativeBestMove(JNIEnv* env, jclass clazz,
                                                    jstring fen, jint depth) {
    (void)clazz;
    if (!fen) return (*env)->NewStringUTF(env, "");
    const char* chars = (*env)->GetStringUTFChars(env, fen, NULL);
    if (!chars) return (*env)->NewStringUTF(env, "");
    uint8_t out[16] = {0};
    size_t n = cm_best_move_san((const uint8_t*)chars, strlen(chars), (int)depth, out, sizeof(out));
    (*env)->ReleaseStringUTFChars(env, fen, chars);
    out[n < sizeof(out) ? n : sizeof(out)-1] = '\0';
    return (*env)->NewStringUTF(env, (const char*)out);
}

JNIEXPORT jint JNICALL
Java_com_chessmaster_app_ChessNative_nativeEvaluate(JNIEnv* env, jclass clazz, jstring fen) {
    (void)clazz;
    if (!fen) return 0;
    const char* chars = (*env)->GetStringUTFChars(env, fen, NULL);
    if (!chars) return 0;
    int score = cm_evaluate((const uint8_t*)chars, strlen(chars));
    (*env)->ReleaseStringUTFChars(env, fen, chars);
    return (jint)score;
}
