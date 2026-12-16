cmake_minimum_required(VERSION 3.22)
project(chessmaster_engine_jni C)

add_library(chessmaster_engine STATIC IMPORTED)
set_target_properties(chessmaster_engine PROPERTIES
    IMPORTED_LOCATION "${CMAKE_CURRENT_SOURCE_DIR}/../jniLibs/${ANDROID_ABI}/libchessmaster_engine.a")

add_library(chessmaster_jni SHARED chessmaster_jni.c)
target_link_libraries(chessmaster_jni chessmaster_engine)
