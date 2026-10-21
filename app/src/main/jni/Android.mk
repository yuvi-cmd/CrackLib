LOCAL_PATH := $(call my-dir)

# ==========================================
# 1. Prebuilt: Dobby
# ==========================================
include $(CLEAR_VARS)
LOCAL_MODULE := dobby
LOCAL_SRC_FILES := dobby/libdobby.a
include $(PREBUILT_STATIC_LIBRARY)

# ==========================================
# 2. Main Shared Library: ArcRoot
#    (curl hook + strings hook merged in main.cpp)
# ==========================================
include $(CLEAR_VARS)

LOCAL_MODULE := ArcRoot
LOCAL_SRC_FILES := main.cpp \
                   Auth.cpp

LOCAL_STATIC_LIBRARIES := dobby

LOCAL_C_INCLUDES := $(LOCAL_PATH)/dobby

# zlib/landroid/ssl/crypto ki ab zaroorat nahi — hum khud curl calls nahi karte
LOCAL_LDLIBS := -llog

# xor.h needs C++14+ (c++17 use karo)
LOCAL_CPPFLAGS := -std=c++17 -O3 -fvisibility=hidden -fexceptions -frtti

include $(BUILD_SHARED_LIBRARY)
