// maplibre-gl v5 has a default export; v6 only has named ones. This works with both.
import * as ml from 'maplibre-gl'

export default ml.default || ml
