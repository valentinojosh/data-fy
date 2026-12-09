package com.github.valentinojosh.datafy.demo;

import jakarta.servlet.Filter;
import org.springframework.boot.web.server.WebServerFactoryCustomizer;
import org.springframework.boot.web.servlet.server.ConfigurableServletWebServerFactory;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.context.annotation.Profile;

import java.net.InetAddress;

@Configuration
@Profile("demo")
class DemoRuntimeConfig {
    @Bean
    WebServerFactoryCustomizer<ConfigurableServletWebServerFactory> demoLoopbackOnly() {
        return factory -> {
            try {
                factory.setAddress(InetAddress.getByAddress(new byte[]{127, 0, 0, 1}));
            } catch (java.net.UnknownHostException e) {
                throw new IllegalStateException("Invalid loopback address", e);
            }
        };
    }

    @Bean
    Filter demoContentPolicy() {
        return (request, response, chain) -> {
            var http = (jakarta.servlet.http.HttpServletResponse) response;
            http.setHeader("Content-Security-Policy", "default-src 'self'; connect-src 'self'; "
                    + "img-src 'self' data:; style-src 'self' 'unsafe-inline'; "
                    + "object-src 'none'; base-uri 'none'; frame-ancestors 'none'; form-action 'none'");
            http.setHeader("Referrer-Policy", "no-referrer");
            http.setHeader("X-Content-Type-Options", "nosniff");
            chain.doFilter(request, response);
        };
    }
}
