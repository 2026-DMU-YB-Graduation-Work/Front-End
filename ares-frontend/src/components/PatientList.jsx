import React, { useId, useMemo, useState } from 'react';
import './PatientList.css';
import { detectionTimestamp, parseDetectionConfidence, parsePriorityScore, sortPatients } from '../utils/survivors';

function detectionTime(value) {
    if (!value) return null;
    const timestamp = detectionTimestamp(value);
    return timestamp ? new Date(timestamp) : null;
}

const measurement = value => typeof value === 'number' && Number.isFinite(value)
    ? value.toLocaleString('ko-KR', { maximumFractionDigits: 1 }) : '미확인';

function PatientList({ patient = [] }) {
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
        <section className="patientList_container" aria-label="탐지 기록">
            <div className="patientList_controls">
                <label className="patientList_search" htmlFor={`${controlId}-search`}>
                    기록 검색
                    <input id={`${controlId}-search`} type="search" value={search}
                        placeholder="기록 번호 · 로봇 · 좌표"
                        onChange={event => { setSearch(event.target.value); setPage(1); }} />
                </label>
                <label htmlFor={`${controlId}-order`}>
                    정렬
                    <select id={`${controlId}-order`} value={order}
                        onChange={event => { setOrder(event.target.value); setPage(1); }}>
                        <option value="priority">구조 우선순위순</option>
                        <option value="latest">최신 탐지순</option>
                    </select>
                </label>
                <label htmlFor={`${controlId}-size`}>
                    페이지당 기록
                    <select id={`${controlId}-size`} value={pageSize}
                        onChange={event => { setPageSize(Number(event.target.value)); setPage(1); }}>
                        {[10, 20, 50].map(size => <option key={size} value={size}>{size}개</option>)}
                    </select>
                </label>
            </div>
            <p className="patientList_guidance">
                탐지 당시 로봇 주변의 온도·습도·가스로 계산한 환경 참고점수(시험 기준)입니다. 높은 점수부터 표시하며 생존 확률을 뜻하지 않습니다.
                {' '}좌표는 로봇의 상대 추정 위치입니다.
            </p>
            {modelCount > 1 && <p className="patientList_unassessed">서로 다른 계산 기준의 기록이 포함되어 있습니다. 점수와 함께 측정값을 확인하세요.</p>}
            {pendingCount > 0 && <div className="patientList_unassessed">
                <span>평가 대기 {pendingCount}건 — 센서 정보가 없어 낮은 위험으로 판단할 수 없습니다.</span>
            </div>}
            {(pendingCount > 0 || pendingOnly) && <label className="patientList_pending_filter">
                <input type="checkbox" checked={pendingOnly}
                    onChange={event => { setPendingOnly(event.target.checked); setPage(1); }} />
                평가 대기만 보기
            </label>}
            <p className="patientList_count" role="status">
                전체 {patient.length}건 · 검색 결과 {filtered.length}건
                {filtered.length > 0 && ` · ${offset + 1}–${Math.min(offset + pageSize, filtered.length)}번째 표시`}
            </p>
            <div key={`${search}|${order}|${pendingOnly}|${currentPage}|${pageSize}`}
                className="patientList_records" tabIndex={0} role="region" aria-label="탐지 기록 목록">
                <ul className="patientList_rows">
                    {visible.map((item, index) => {
                        const confidence = parseDetectionConfidence(item.detectionConfidence);
                        const priority = parsePriorityScore(item.priorityScore);
                        const detectedAt = detectionTime(item.detectedAt);
                        return <li key={item.id ?? `detection-${offset + index}`} className="patientList_row">
                            <div className="patientList_identity">
                                <strong>{item.name || `탐지 기록 ${item.id ?? offset + index + 1}`}</strong>
                                <span>기록 #{item.id ?? '미확인'} · 로봇 {item.robotId ?? '미확인'}</span>
                            </div>
                            <div className="patientList_details">
                                <span>X : {item.lat ?? '-'}, Y : {item.lng ?? '-'}</span>
                                {detectedAt ? <time dateTime={detectedAt.toISOString()}>
                                    {detectedAt.toLocaleString('ko-KR')}
                                </time> : <span>탐지 시각 미확인</span>}
                                {confidence !== null && <span>탐지 신뢰도 : {(confidence * 100).toFixed(1)}%</span>}
                                <span>온도 {measurement(item.environment?.temperature)}°C · 습도 {measurement(item.environment?.humidity)}%</span>
                                <span>가스 {measurement(item.environment?.gasLevel)} {item.environment?.gasUnit || '(단위 미확인)'}</span>
                                {Number.isFinite(item.environment?.measuredAt) && <span>
                                    센서 프레임: {new Date(item.environment.measuredAt).toLocaleString('ko-KR')}
                                </span>}
                                <span>온습도 측정: {Number.isFinite(item.environment?.dhtMeasuredAt)
                                    ? new Date(item.environment.dhtMeasuredAt).toLocaleString('ko-KR')
                                    : '측정 시각 미확인'}</span>
                            </div>
                            <span className={`patientList_priority${priority === null ? ' patientList_pending' : ''}`}>
                                {priority === null ? '평가 대기' : `우선순위 점수 ${priority.toLocaleString('ko-KR', { maximumFractionDigits: 2 })}`}
                            </span>
                        </li>;
                    })}
                </ul>
                {filtered.length === 0 && <p className="patientList_empty">해당 조건의 탐지 기록이 없습니다.</p>}
            </div>
            <nav className="patientList_pager" aria-label="탐지 기록 페이지">
                <button type="button" disabled={currentPage === 1} onClick={() => setPage(1)}>첫 페이지</button>
                <button type="button" disabled={currentPage === 1} onClick={() => setPage(currentPage - 1)}>이전</button>
                <span aria-live="polite">{currentPage} / {totalPages} 페이지</span>
                <button type="button" disabled={currentPage === totalPages} onClick={() => setPage(currentPage + 1)}>다음</button>
                <button type="button" disabled={currentPage === totalPages} onClick={() => setPage(totalPages)}>마지막</button>
            </nav>
        </section>
    );
}
export default PatientList;
