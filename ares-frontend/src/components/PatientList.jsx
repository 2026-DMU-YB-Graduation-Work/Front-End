import React,{ useState } from "react";
import './PatientList.css';
import { parseDetectionConfidence } from '../utils/survivors';

const FILTERS = [
    { label: '전체', value: '전체' },
    { label: '탐지', value: '사람 탐지' },
];

function PatientList({patient}){
    const [filter, setFilter] = useState('전체');

    const filterData = patient.filter(p=>
        filter === '전체' ? true : p.status === filter
    );

    return(
        <div className="patientList_container">
            <div className="filter_group">
                {FILTERS.map(({ label, value }) => (
                    <button
                    type="button"
                    key={value}
                    className={filter === value ? "btn_active" : ""}
                    aria-pressed={filter === value}
                    onClick={()=> setFilter(value)}
                    >
                        {label}
                    </button>
                ))}
            </div>

            <div className="cards_wrapper">
                {filterData.map((item, index )=> {
                    const confidence = parseDetectionConfidence(item.detectionConfidence);
                    return <div key={item.id ?? `detection-${index}`} className="patient_card">
                        <div className="info">
                            <h3>{item.name || `탐지 인원 ${index + 1}`}</h3>
                            <p>X : {item.lat}, Y : {item.lng}</p>
                            {confidence !== null && (
                                <p>탐지 신뢰도 : {(confidence * 100).toFixed(1)}%</p>
                            )}
                            
                        </div>
                        <span className="badge detection">{item.status}</span>
                    </div>;
                })}
                {filterData.length === 0 && (
                    <p className="patient_empty" role="status">해당 조건의 탐지 기록이 없습니다.</p>
                )}
            </div>
        </div>
    )
}
export default PatientList;
