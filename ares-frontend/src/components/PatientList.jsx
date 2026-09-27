import React, { useId, useMemo, useState } from 'react';
import { detectionTimestamp, parseDetectionConfidence, parsePriorityScore, sortPatients } from '../utils/survivors';

// ─── 공통 스타일 ──────────────────────────────────────────
const CONTROL_LABEL = 'flex flex-col gap-1.5 font-mono text-[11px] font-bold tracking-[0.5px] text-ares-text/55';
const FIELD =
    'h-10 rounded-lg border border-white/15 bg-white/5 px-3 font-sans text-sm font-normal text-ares-text outline-none transition-all duration-200 placeholder:text-ares-text/35 focus:border-mint focus:shadow-[0_0_0_3px_rgba(0,215,204,0.15)]';
const SELECT = `${FIELD} cursor-pointer appearance-none pr-8 [&>option]:bg-[#18181C] [&>option]:text-ares-text`;
const DETAIL = 'font-mono text-[11px] text-ares-text/55';
const PAGER_BTN =
    'cursor-pointer rounded-md border border-white/12 px-2.5 py-1.5 font-mono text-[11px] font-bold text-ares-text/70 transition-colors duration-150 enabled:hover:border-mint/50 enabled:hover:text-mint disabled:cursor-not-allowed disabled:opacity-30';

// select 오른쪽 화살표
function SelectArrow() {
    return (
        <svg className="pointer-events-none absolute right-2.5 bottom-3 size-3.5 text-ares-text/60" fill="none" viewBox="0 0 24 24" stroke="currentColor" aria-hidden="true">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M19 9l-7 7-7-7" />
        </svg>
    );
}

function detectionTime(value) {
    if (!value) return null;
    const timestamp = detectionTimestamp(value);
    return timestamp ? new Date(timestamp) : null;
}

const measurement = value => typeof value === 'number' && Number.isFinite(value)
    ? value.toLocaleString('ko-KR', { maximumFractionDigits: 1 }) : '미확인';

function PatientList({ patient = [] }) {
    // ─── 로직은 main 코드와 동일 ───
    const controlId = useId();
    const [search, setSearch] = useState('');
    const [order, setOrder] = useState('priority');
    const [pageSize, setPageSize] = useState(10);
    const [page, setPage] = useState(1);
    const [pendingOnly, setPendingOnly] = useState(false);
    const pendingCount = patient.filter(item => parsePriorityScore(item.priorityScore) === null).length;
    const modelCount = new Set(patient.filter(item => parsePriorityScore(item.priorityScore) !== null)
        .map(item => item.priorityModel).filter(Boolean)).size;
    const filtered = useMemo(() => {
        const query = search.trim().toLocaleLowerCase();
        return sortPatients(patient.filter(item => (!pendingOnly || parsePriorityScore(item.priorityScore) === null)
            && (!query || [
            item.id, item.name, item.robotId, item.lat, item.lng,
        ].some(value => value != null && String(value).toLocaleLowerCase().includes(query)))), order);
    }, [patient, search, order, pendingOnly]);
    const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize));
    const currentPage = Math.min(page, totalPages);
    // Keep the selected page on refresh, but do not restore an invalid page if records later grow.
    if (page !== currentPage) setPage(currentPage);
    const offset = (currentPage - 1) * pageSize;
    const visible = filtered.slice(offset, offset + pageSize);

    return (
        <section className="flex flex-col gap-3" aria-label="탐지 기록">

            {/* ─── 검색 · 정렬 · 페이지 크기 ─── */}
            <div className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_auto_auto]">
                <label className={CONTROL_LABEL} htmlFor={`${controlId}-search`}>
                    기록 검색
                    <span className="relative">
                        <svg className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-ares-text/40" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2" aria-hidden="true">
                            <circle cx="11" cy="11" r="7" /><path strokeLinecap="round" d="M20 20l-3.5-3.5" />
                        </svg>
                        <input id={`${controlId}-search`} type="search" value={search}
                            placeholder="기록 번호 · 로봇 · 좌표"
                            className={`${FIELD} w-full pl-9`}
                            onChange={event => { setSearch(event.target.value); setPage(1); }} />
                    </span>
                </label>
                <label className={`${CONTROL_LABEL} relative`} htmlFor={`${controlId}-order`}>
                    정렬
                    <select id={`${controlId}-order`} value={order} className={SELECT}
                        onChange={event => { setOrder(event.target.value); setPage(1); }}>
                        <option value="priority">구조 우선순위순</option>
                        <option value="latest">최신 탐지순</option>
                    </select>
                    <SelectArrow />
                </label>
                <label className={`${CONTROL_LABEL} relative`} htmlFor={`${controlId}-size`}>
                    페이지당 기록
                    <select id={`${controlId}-size`} value={pageSize} className={SELECT}
                        onChange={event => { setPageSize(Number(event.target.value)); setPage(1); }}>
                        {[10, 20, 50].map(size => <option key={size} value={size}>{size}개</option>)}
                    </select>
                    <SelectArrow />
                </label>
            </div>

            {/* ─── 안내 ─── */}
            <p className="rounded-lg border border-white/6 bg-white/3 px-3.5 py-2.5 text-xs leading-relaxed text-ares-text/55">
                탐지 당시 로봇 주변의 온도·습도·가스로 계산한 환경 참고점수(시험 기준)입니다. 높은 점수부터 표시하며 생존 확률을 뜻하지 않습니다.
                {' '}좌표는 로봇의 상대 추정 위치입니다.
            </p>
            {modelCount > 1 && (
                <p className="rounded-lg border border-warning/35 bg-warning/8 px-3.5 py-2.5 text-xs text-warning">
                    서로 다른 계산 기준의 기록이 포함되어 있습니다. 점수와 함께 측정값을 확인하세요.
                </p>
            )}
            {pendingCount > 0 && (
                <div className="rounded-lg border border-warning/35 bg-warning/8 px-3.5 py-2.5 text-xs text-warning">
                    <span>평가 대기 {pendingCount}건 — 센서 정보가 없어 낮은 위험으로 판단할 수 없습니다.</span>
                </div>
            )}
            {(pendingCount > 0 || pendingOnly) && (
                <label className="inline-flex w-fit cursor-pointer items-center gap-2 font-mono text-xs text-ares-text/70">
                    <input type="checkbox" checked={pendingOnly} className="size-4 cursor-pointer accent-mint"
                        onChange={event => { setPendingOnly(event.target.checked); setPage(1); }} />
                    평가 대기만 보기
                </label>
            )}

            <p className="font-mono text-[11px] text-ares-text/45" role="status">
                전체 {patient.length}건 · 검색 결과 {filtered.length}건
                {filtered.length > 0 && ` · ${offset + 1}–${Math.min(offset + pageSize, filtered.length)}번째 표시`}
            </p>

            {/* ─── 기록 목록 ─── */}
            <div key={`${search}|${order}|${pendingOnly}|${currentPage}|${pageSize}`}
                className="rounded-xl outline-none animate-fade-up focus-visible:ring-2 focus-visible:ring-mint/50"
                tabIndex={0} role="region" aria-label="탐지 기록 목록">
                <ul className="m-0 flex list-none flex-col gap-2 p-0">
                    {visible.map((item, index) => {
                        const confidence = parseDetectionConfidence(item.detectionConfidence);
                        const priority = parsePriorityScore(item.priorityScore);
                        const detectedAt = detectionTime(item.detectedAt);
                        return <li
                            key={item.id ?? `detection-${offset + index}`}
                            className="grid gap-3 rounded-xl border border-white/6 bg-white/3 px-4 py-3.5 transition-colors duration-150 hover:border-mint/35 hover:bg-mint/5 md:grid-cols-[minmax(0,180px)_minmax(0,1fr)_auto] md:items-center"
                        >
                            <div className="flex min-w-0 flex-col gap-1">
                                <strong className="truncate text-sm font-bold text-ares-text">{item.name || `탐지 기록 ${item.id ?? offset + index + 1}`}</strong>
                                <span className="font-mono text-[11px] text-ares-text/45">기록 #{item.id ?? '미확인'} · 로봇 {item.robotId ?? '미확인'}</span>
                            </div>
                            <div className="flex min-w-0 flex-wrap gap-x-3 gap-y-1">
                                <span className="font-mono text-[11px] font-bold text-mint">X : {item.lat ?? '-'}, Y : {item.lng ?? '-'}</span>
                                {detectedAt ? <time dateTime={detectedAt.toISOString()} className={DETAIL}>
                                    {detectedAt.toLocaleString('ko-KR')}
                                </time> : <span className={DETAIL}>탐지 시각 미확인</span>}
                                {confidence !== null && <span className="font-mono text-[11px] font-bold text-safe">탐지 신뢰도 : {(confidence * 100).toFixed(1)}%</span>}
                                <span className={DETAIL}>온도 {measurement(item.environment?.temperature)}°C · 습도 {measurement(item.environment?.humidity)}%</span>
                                <span className={DETAIL}>가스 {measurement(item.environment?.gasLevel)} {item.environment?.gasUnit || '(단위 미확인)'}</span>
                                {Number.isFinite(item.environment?.measuredAt) && <span className={DETAIL}>
                                    센서 프레임: {new Date(item.environment.measuredAt).toLocaleString('ko-KR')}
                                </span>}
                                <span className={DETAIL}>온습도 측정: {Number.isFinite(item.environment?.dhtMeasuredAt)
                                    ? new Date(item.environment.dhtMeasuredAt).toLocaleString('ko-KR')
                                    : '측정 시각 미확인'}</span>
                            </div>
                            <span className={`w-fit whitespace-nowrap rounded-full border px-3 py-1 font-mono text-[11px] font-bold ${
                                priority === null
                                    ? 'border-warning/40 bg-warning/10 text-warning'
                                    : 'border-mint/40 bg-mint/10 text-mint'
                            }`}>
                                {priority === null ? '평가 대기' : `우선순위 점수 ${priority.toLocaleString('ko-KR', { maximumFractionDigits: 2 })}`}
                            </span>
                        </li>;
                    })}
                </ul>
                {filtered.length === 0 && (
                    <p className="rounded-xl border border-dashed border-white/10 py-10 text-center font-mono text-[13px] text-ares-text/40">
                        해당 조건의 탐지 기록이 없습니다.
                    </p>
                )}
            </div>

            {/* ─── 페이지 이동 ─── */}
            <nav className="flex flex-wrap items-center justify-center gap-1.5 pt-1" aria-label="탐지 기록 페이지">
                <button type="button" className={PAGER_BTN} disabled={currentPage === 1} onClick={() => setPage(1)}>첫 페이지</button>
                <button type="button" className={PAGER_BTN} disabled={currentPage === 1} onClick={() => setPage(currentPage - 1)}>이전</button>
                <span aria-live="polite" className="px-2 font-mono text-xs font-bold text-mint">{currentPage} / {totalPages} 페이지</span>
                <button type="button" className={PAGER_BTN} disabled={currentPage === totalPages} onClick={() => setPage(currentPage + 1)}>다음</button>
                <button type="button" className={PAGER_BTN} disabled={currentPage === totalPages} onClick={() => setPage(totalPages)}>마지막</button>
            </nav>
        </section>
    );
}
export default PatientList;