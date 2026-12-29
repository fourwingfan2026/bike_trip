import ssl

import truststore

# Trusts what the operating system trusts. Python's own list can be missing on
# macOS, or lack the certificate an antivirus or proxy adds.
system_certs = truststore.SSLContext(ssl.PROTOCOL_TLS_CLIENT)
