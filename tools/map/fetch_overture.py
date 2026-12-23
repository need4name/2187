"""Download one layer of Overture Maps data for a box of the world, straight from its public files.

usage: fetch_overture.py THEME TYPE OUT.parquet LON_MIN LAT_MIN LON_MAX LAT_MAX

THEME/TYPE pairs used by the game: transportation/segment, buildings/building, base/land_use, base/land,
base/water, base/infrastructure. Set OVERTURE_RELEASE to pick a release. Behind a proxy, HTTPS_PROXY is used
and SSL_CERT_FILE (if set) is trusted."""
import os, sys, time
from urllib.parse import urlparse
import pyarrow.dataset as ds, pyarrow.fs as pafs, pyarrow.parquet as pq

RELEASE = os.environ.get('OVERTURE_RELEASE', '2026-11-18.0')
theme, typ, out = sys.argv[1:4]
x0, y0, x1, y1 = map(float, sys.argv[4:8])
kw = dict(anonymous=True, region='us-west-2')
if os.environ.get('HTTPS_PROXY'):
    p = urlparse(os.environ['HTTPS_PROXY'])
    kw['proxy_options'] = {'scheme': p.scheme, 'host': p.hostname, 'port': p.port}
if os.environ.get('SSL_CERT_FILE'): kw['tls_ca_file_path'] = os.environ['SSL_CERT_FILE']
fs = pafs.S3FileSystem(**kw)
t = time.time()
d = ds.dataset(f'overturemaps-us-west-2/release/{RELEASE}/theme={theme}/type={typ}/', filesystem=fs, format='parquet')
b = lambda k: ds.field('bbox', k)
tab = d.to_table(filter=(b('xmin') > x0) & (b('xmax') < x1) & (b('ymin') > y0) & (b('ymax') < y1),
                 batch_readahead=4, fragment_readahead=16)
pq.write_table(tab, out)
print(typ, tab.num_rows, 'rows', round(time.time() - t), 's')
