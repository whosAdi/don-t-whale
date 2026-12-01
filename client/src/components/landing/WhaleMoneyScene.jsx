export default function WhaleMoneyScene() {
  return (
    <div className="whale-scene" role="img" aria-label="A whale swimming along waves of money">
      <svg viewBox="0 0 600 420" xmlns="http://www.w3.org/2000/svg" aria-hidden="true" focusable="false">
        <defs>
          <linearGradient id="sea-wash" x1="0" y1="0" x2="1" y2="1">
            <stop stopColor="#e4f3e9" />
            <stop offset="1" stopColor="#c8e4d8" />
          </linearGradient>
          <linearGradient id="money-wave" x1="0" y1="0" x2="0" y2="1">
            <stop stopColor="#a7d8aa" />
            <stop offset="1" stopColor="#5caa8a" />
          </linearGradient>
        </defs>

        <circle cx="302" cy="208" r="188" fill="url(#sea-wash)" />
        <circle cx="302" cy="208" r="164" fill="none" stroke="#f7fbf4" strokeWidth="2" opacity=".75" />

        <g className="money-spark money-spark-one"><circle cx="104" cy="152" r="19" fill="#e4bc68" stroke="#fff2c7" strokeWidth="4" /><text x="104" y="159" textAnchor="middle">$</text></g>
        <g className="money-spark money-spark-two"><circle cx="480" cy="77" r="15" fill="#e4bc68" stroke="#fff2c7" strokeWidth="3" /><text x="480" y="83" textAnchor="middle">$</text></g>
        <g className="money-spark money-spark-three"><circle cx="510" cy="228" r="12" fill="#e4bc68" stroke="#fff2c7" strokeWidth="3" /><text x="510" y="233" textAnchor="middle">$</text></g>

        <g className="whale-swim">
          <svg x="90" y="67" width="420" height="280" viewBox="0 0 420 280">
            <path d="M63 150C65 103 111 77 178 77C239 77 288 106 309 148C327 147 346 133 357 113C366 134 363 151 351 165C364 177 378 181 393 179C380 199 350 204 329 187C304 225 254 244 197 241C124 237 74 204 63 150Z" fill="#123B50" />
            <path d="M116 150.5C119.038 150.5 121.5 148.038 121.5 145C121.5 141.962 119.038 139.5 116 139.5C112.962 139.5 110.5 141.962 110.5 145C110.5 148.038 112.962 150.5 116 150.5Z" fill="#fffefa" />
            <path d="M171 77C165 69 162 62 164 55M188 77C194 69 197 62 195 55" stroke="#123B50" strokeWidth="4.5" strokeLinecap="round" />
            <path d="M180 56C193.807 56 205 44.8071 205 31C205 17.1929 193.807 6 180 6C166.193 6 155 17.1929 155 31C155 44.8071 166.193 56 180 56Z" fill="#EAB44F" />
            <path d="M187 24C183 20 174 19 171 24C167 29 172 33 179 33C187 33 191 38 187 43C183 48 175 48 171 44M180 15V48" stroke="#123B50" strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </g>

        <g className="money-wave-back">
          <path d="M-28 280 C65 243 143 253 215 283 C292 316 367 280 439 270 C510 260 560 286 628 265 L628 420 L-28 420Z" fill="#b9ddbb" />
          <path d="M-28 284 C65 247 143 257 215 287 C292 320 367 284 439 274 C510 264 560 290 628 269" fill="none" stroke="#f3f8dd" strokeWidth="3" opacity=".75" />
        </g>
        <g className="floating-note floating-note-one" transform="translate(66 275) rotate(-13)">
          <rect width="76" height="43" rx="6" fill="#e5edb1" stroke="#4f926e" strokeWidth="3" />
          <rect x="7" y="7" width="62" height="29" rx="3" fill="none" stroke="#80b584" strokeWidth="2" />
          <circle cx="38" cy="21.5" r="12" fill="#b9d79c" /><text x="38" y="27" textAnchor="middle">$</text>
        </g>
        <g className="floating-note floating-note-two" transform="translate(409 268) rotate(12)">
          <rect width="81" height="46" rx="6" fill="#e5edb1" stroke="#4f926e" strokeWidth="3" />
          <rect x="7" y="7" width="67" height="32" rx="3" fill="none" stroke="#80b584" strokeWidth="2" />
          <circle cx="40.5" cy="23" r="13" fill="#b9d79c" /><text x="40.5" y="29" textAnchor="middle">$</text>
        </g>
        <g className="money-wave-front">
          <path d="M-25 327 C55 300 130 311 203 333 C282 357 339 323 415 311 C503 298 559 322 625 309 L625 420 L-25 420Z" fill="url(#money-wave)" />
          <path d="M-25 330 C55 303 130 314 203 336 C282 360 339 326 415 314 C503 301 559 325 625 312" fill="none" stroke="#e8f4ce" strokeWidth="4" opacity=".8" />
          <path d="M-25 369 C68 344 133 353 201 373 C280 396 342 364 418 352 C505 338 565 361 625 351" fill="none" stroke="#d0e9ad" strokeWidth="2" opacity=".65" />
        </g>
      </svg>
    </div>
  )
}
