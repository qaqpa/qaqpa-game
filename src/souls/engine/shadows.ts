// Мягкие тени без зерна. В three.js выборка из карты теней «дрожит» случайным углом в каждом пикселе —
// вблизи это выглядит как крупный песок. Здесь ровная выборка 3×3 с весами и плавное исчезновение теней на краю карты.
import * as THREE from 'three';

const chunk = THREE.ShaderChunk as Record<string, string>;
const src = chunk.shadowmap_pars_fragment;
const from = src.indexOf('vec2 texelSize = vec2( 1.0 ) / shadowMapSize;'), end = src.indexOf(') * 0.2;', from);
if (from > 0 && end > 0)
  chunk.shadowmap_pars_fragment = `${src.slice(0, from)}
				vec2 tx = vec2( shadowRadius ) / shadowMapSize; vec3 sc = shadowCoord.xyz; float sum = 0.0;
				for ( int y = -1; y <= 1; y ++ ) for ( int x = -1; x <= 1; x ++ ) sum += texture( shadowMap, vec3( sc.xy + vec2( x, y ) * tx, sc.z ) ) * ( x == 0 ? 2.0 : 1.0 ) * ( y == 0 ? 2.0 : 1.0 );
				vec2 e = abs( sc.xy - 0.5 );
				shadow = mix( sum / 16.0, 1.0, smoothstep( 0.42, 0.495, max( e.x, e.y ) ) );
${src.slice(end + ') * 0.2;'.length)}`;
else console.warn('[souls] тени: версия three.js изменилась, работает стандартная выборка');
