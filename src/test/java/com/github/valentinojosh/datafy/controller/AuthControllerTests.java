package com.github.valentinojosh.datafy.controller;

import com.github.valentinojosh.datafy.config.SpotifyApiFactory;
import org.apache.hc.core5.http.Header;
import org.apache.hc.core5.http.HttpEntity;
import org.apache.hc.core5.http.io.entity.EntityUtils;
import org.apache.hc.core5.net.URIBuilder;
import org.junit.jupiter.api.Test;
import org.mockito.ArgumentCaptor;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import se.michaelthelin.spotify.IHttpManager;
import se.michaelthelin.spotify.SpotifyApi;

import java.io.IOException;
import java.net.URI;
import java.util.Collections;
import java.util.Map;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.*;

class AuthControllerTests {
    private static final String CALLBACK = "http://127.0.0.1:3000/auth-callback";
    private final SpotifyApiFactory spotifyApiFactory = mock(SpotifyApiFactory.class);
    private final IHttpManager transport = mock(IHttpManager.class);
    private final AuthController controller = new AuthController(spotifyApiFactory);

    @Test
    void rejectsMissingAuthorizationCodeBeforeCallingSpotify() {
        ResponseEntity<?> response = controller.handleAuthCode(Collections.emptyMap());

        assertEquals(HttpStatus.BAD_REQUEST, response.getStatusCode());
        verifyNoInteractions(spotifyApiFactory, transport);
    }

    @Test
    void rejectsBlankAuthorizationCodeBeforeCallingSpotify() {
        ResponseEntity<?> response = controller.handleAuthCode(Map.of("code", "  "));

        assertEquals(HttpStatus.BAD_REQUEST, response.getStatusCode());
        verifyNoInteractions(spotifyApiFactory, transport);
    }

    @Test
    void exchangesCodeAndReturnsOnlyTheFictionalAccessToken() throws Exception {
        useMockTransport();
        when(transport.post(any(URI.class), any(Header[].class), any(HttpEntity.class))).thenReturn("""
                {"access_token":"fixture-access","token_type":"Bearer","scope":"user-top-read",
                 "expires_in":3600,"refresh_token":"fixture-refresh"}
                """);

        var response = controller.handleAuthCode(Map.of("code", "fixture-code"));

        assertEquals(HttpStatus.OK, response.getStatusCode());
        assertEquals("fixture-access", response.getBody());
        var uri = ArgumentCaptor.forClass(URI.class);
        var body = ArgumentCaptor.forClass(HttpEntity.class);
        verify(transport).post(uri.capture(), any(Header[].class), body.capture());
        assertEquals("accounts.spotify.com", uri.getValue().getHost());
        assertEquals("/api/token", uri.getValue().getPath());
        String form = EntityUtils.toString(body.getValue());
        assertTrue(form.contains("code=fixture-code"));
        assertTrue(form.contains("grant_type=authorization_code"));
    }

    @Test
    void handlesTransportFailureWithoutReturningProviderDetails() throws Exception {
        useMockTransport();
        when(transport.post(any(URI.class), any(Header[].class), any(HttpEntity.class)))
                .thenThrow(new IOException("synthetic transport detail"));

        var response = controller.handleAuthCode(Map.of("code", "fixture-code"));

        assertEquals(HttpStatus.BAD_REQUEST, response.getStatusCode());
        assertEquals("Error: Failed to exchange code for token", response.getBody());
        verify(transport).post(any(URI.class), any(Header[].class), any(HttpEntity.class));
    }

    @Test
    void buildsTheExpectedAuthorizationUrlWithoutUsingTransport() throws Exception {
        useMockTransport();

        var url = new URIBuilder(controller.userLogin());
        var query = new java.util.HashMap<String, String>();
        url.getQueryParams().forEach(parameter -> query.put(parameter.getName(), parameter.getValue()));

        assertEquals("https", url.getScheme());
        assertEquals("accounts.spotify.com", url.getHost());
        assertEquals("/authorize", url.getPath());
        assertEquals("code", query.get("response_type"));
        assertEquals(CALLBACK, query.get("redirect_uri"));
        assertEquals("user-top-read user-read-recently-played", query.get("scope"));
        assertEquals("true", query.get("show_dialog"));
        verifyNoInteractions(transport);
    }

    private void useMockTransport() {
        when(spotifyApiFactory.create()).thenReturn(new SpotifyApi.Builder()
                .setClientId("fixture-app")
                .setClientSecret("fictional-value")
                .setRedirectUri(URI.create(CALLBACK))
                .setHttpManager(transport)
                .build());
    }
}
