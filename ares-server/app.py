"""Retired development shim.

Video is served by RaspberryPi/app.py and proxied through the authenticated
Spring endpoint.  Keeping an unauthenticated duplicate control server here
would bypass that security boundary, so this module intentionally exposes no
network service.
"""


def main():
    raise SystemExit(
        "Front-End/ares-server is retired. Start RaspberryPi/app.py and the Spring backend instead."
    )


if __name__ == "__main__":
    main()
