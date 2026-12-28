package com.talentra.portal.resumes;

import java.net.URI;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.web.server.ResponseStatusException;
import software.amazon.awssdk.auth.credentials.AwsBasicCredentials;
import software.amazon.awssdk.auth.credentials.StaticCredentialsProvider;
import software.amazon.awssdk.core.sync.RequestBody;
import software.amazon.awssdk.regions.Region;
import software.amazon.awssdk.services.s3.S3Client;
import software.amazon.awssdk.services.s3.S3Configuration;
import software.amazon.awssdk.services.s3.model.DeleteObjectRequest;
import software.amazon.awssdk.services.s3.model.GetObjectRequest;
import software.amazon.awssdk.services.s3.model.PutObjectRequest;
import software.amazon.awssdk.services.s3.model.ServerSideEncryption;
import software.amazon.awssdk.core.ResponseBytes;
import software.amazon.awssdk.services.s3.model.GetObjectResponse;

@Service
@ConditionalOnProperty(name = "app.storage.mode", havingValue = "s3")
public class S3CompatibleDocumentStorage implements DocumentStorage {
    private final S3Client client;
    private final String bucket;
    public S3CompatibleDocumentStorage(@Value("${app.storage.s3.endpoint}") String endpoint,
                                      @Value("${app.storage.s3.region:us-east-1}") String region,
                                      @Value("${app.storage.s3.bucket}") String bucket,
                                      @Value("${app.storage.s3.access-key}") String accessKey,
                                      @Value("${app.storage.s3.secret-key}") String secretKey) {
        if (endpoint.isBlank() || bucket.isBlank() || accessKey.isBlank() || secretKey.isBlank()) {
            throw new IllegalStateException("S3 storage requires endpoint, bucket, access key, and secret key configuration");
        }
        this.bucket = bucket;
        this.client = S3Client.builder()
            .endpointOverride(URI.create(endpoint))
            .region(Region.of(region))
            .credentialsProvider(StaticCredentialsProvider.create(AwsBasicCredentials.create(accessKey, secretKey)))
            .serviceConfiguration(S3Configuration.builder().pathStyleAccessEnabled(true).build())
            .build();
    }
    @Override public void store(String key, String contentType, byte[] bytes) {
        try {
            client.putObject(PutObjectRequest.builder().bucket(bucket).key(key).contentType(contentType)
                .serverSideEncryption(ServerSideEncryption.AES256).build(), RequestBody.fromBytes(bytes));
        } catch (RuntimeException exception) {
            throw new ResponseStatusException(HttpStatus.BAD_GATEWAY, "Resume could not be stored in object storage", exception);
        }
    }
    @Override public byte[] load(String key) {
        try {
            ResponseBytes<GetObjectResponse> response = client.getObjectAsBytes(GetObjectRequest.builder().bucket(bucket).key(key).build());
            return response.asByteArray();
        } catch (software.amazon.awssdk.services.s3.model.NoSuchKeyException exception) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Resume file is missing");
        } catch (RuntimeException exception) {
            throw new ResponseStatusException(HttpStatus.BAD_GATEWAY, "Resume could not be read from object storage", exception);
        }
    }
    @Override public void delete(String key) {
        try { client.deleteObject(DeleteObjectRequest.builder().bucket(bucket).key(key).build()); }
        catch (RuntimeException exception) {
            throw new ResponseStatusException(HttpStatus.BAD_GATEWAY, "Resume could not be deleted from object storage", exception);
        }
    }
}
