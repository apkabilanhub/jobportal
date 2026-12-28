package com.talentra.portal.resumes;

import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.StandardOpenOption;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.web.server.ResponseStatusException;

@Service
@ConditionalOnProperty(name = "app.storage.mode", havingValue = "local", matchIfMissing = true)
public class LocalDocumentStorage implements DocumentStorage {
    private final Path root;
    public LocalDocumentStorage(@Value("${app.storage.local-directory:uploads-private}") String directory) {
        this.root = Path.of(directory).toAbsolutePath().normalize();
    }
    private Path path(String key) {
        Path resolved = root.resolve(key).normalize();
        if (!resolved.startsWith(root)) throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Invalid document key");
        return resolved;
    }
    @Override public void store(String key, String contentType, byte[] bytes) {
        try {
            Files.createDirectories(root);
            Files.write(path(key), bytes, StandardOpenOption.CREATE_NEW, StandardOpenOption.WRITE);
        } catch (IOException exception) {
            throw new ResponseStatusException(HttpStatus.INTERNAL_SERVER_ERROR, "Resume could not be stored", exception);
        }
    }
    @Override public byte[] load(String key) {
        Path resolved = path(key);
        if (!Files.isRegularFile(resolved)) throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Resume file is missing");
        try { return Files.readAllBytes(resolved); }
        catch (IOException exception) { throw new ResponseStatusException(HttpStatus.INTERNAL_SERVER_ERROR, "Resume could not be read"); }
    }
    @Override public void delete(String key) {
        try { Files.deleteIfExists(path(key)); }
        catch (IOException exception) { throw new ResponseStatusException(HttpStatus.INTERNAL_SERVER_ERROR, "Resume file could not be deleted"); }
    }
}
