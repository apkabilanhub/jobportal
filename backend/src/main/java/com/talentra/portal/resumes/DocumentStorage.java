package com.talentra.portal.resumes;

public interface DocumentStorage {
    void store(String key, String contentType, byte[] bytes);
    byte[] load(String key);
    void delete(String key);
}
