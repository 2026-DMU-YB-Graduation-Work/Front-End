import React, { useState } from 'react';
import './MissionAdd.css';
import { REGION_DATA } from '../context/RegionData';
import { useMissions } from '../context/MissionContext';

function MissionAdd() {
    const [missionText, setMissionText] = useState("");

    const [selectSido, setSelectSido] = useState("");
    const [selectGunGu, setSelectGunGu] = useState("");
    const [selectDong, setSelectDong] = useState("");

    const [selectedMissionId, setSelectedMissionId] = useState(null);

    const { missions, addMission, deleteMission, addZoneToMission, deleteZoneFromMission } = useMissions();

    //시, 도 변경
    const sidoChangeHandler=(e)=>{
        setSelectSido(e.target.value);
        setSelectGunGu("");
        setSelectDong("");
    };

    //구, 군 변경
    const gunguChangeHandler=(e)=>{
        setSelectGunGu(e.target.value);
        setSelectDong("");
    };

    // 미션 등록
    const addMissionHandler = (e) => {
        e.preventDefault();

        if(!selectSido || !selectGunGu || ! selectDong){
            return alert("지역(시/도, 구/군, 동)을 모두 선택해주세요.");
        }
        if (!missionText.trim()) return alert("사고 종류 및 상세 내용을 입력해주세요.");

        const fullMissionText = `[${selectSido} ${selectGunGu} ${selectDong}] ${missionText}`;
        addMission(fullMissionText);

        setMissionText(""); 

        setSelectSido("");
        setSelectGunGu("");
        setSelectDong("");
    };

    // 미션 삭제
    const deleteMissionHandler = (id, e) => {
        e.stopPropagation();
        if(window.confirm("이 미션을 삭제하시겠습니까?")) {
            deleteMission(id);
            if(selectedMissionId === id) setSelectedMissionId(null);    
        }
    };

    //구역 추가
    const addZoneHandler=(missionId, zoneName)=>{
        if(!zoneName.trim()) return alert("구역 이름을 입력해주세요.");
        addZoneToMission(missionId, zoneName);
    };

    const cardSelectHandler = (id) => {
        setSelectedMissionId(selectedMissionId === id ? null : id);
    };

    //구역 삭제
    const deleteZoneHandler = (missionId, zoneId) => {
        if(window.confirm("이 구역을 삭제하시겠습니까?")) {
            deleteZoneFromMission(missionId, zoneId);
        }
    };

    return (
        <div className="mission_container">
            <div className="mission_header">
                <h2>미션 등록 및 관리</h2>
                <p>새로운 미션을 할당하고 현재 진행 중인 미션을 확인하세요.</p>
            </div>

            <div className="mission_input_section">
                <form onSubmit={addMissionHandler} className="mission_form">

                    <div className="region_select_group">
                        <select value={selectSido} onChange={sidoChangeHandler} className='region_select'>
                            <option value="">시/도 선택</option>
                            {Object.keys(REGION_DATA).map(sido =>(
                                <option key={sido} value={sido}>{sido}</option>
                            ))}
                        </select>
                        <select 
                            value={selectGunGu}
                            onChange={gunguChangeHandler}
                            disabled={!selectSido}
                            className='region_select'
                            >
                                <option value="">구/군 선택</option>
                                {selectSido && Object.keys(REGION_DATA[selectSido]).map(ungu => (
                                    <option key={ungu} value={ungu}>{ungu}</option>
                                ))}
                            </select>
                        <select
                            value={selectDong}
                            onChange={(e)=> setSelectDong(e.target.value)}
                            disabled={!selectGunGu}
                            className='region_select'
                        >
                            <option value="">동/읍/면 선택</option>
                            {selectGunGu && REGION_DATA[selectSido][selectGunGu].map(dong => (
                                <option key={dong} value={dong}>{dong}</option>
                            ))}
                        </select>
                    </div>
                    <input 
                        type="text" 
                        value={missionText}
                        onChange={(e) => setMissionText(e.target.value)}
                        placeholder="미션 내용을 입력하세요."
                        className="mission_input"
                    />
                    <button type="submit" className="mission_add_btn">등록</button>
                </form>
            </div>

            <div className="mission_list">
                <h3>현재 미션 목록 <span className="mission_count">{missions.length}</span></h3>
                <div className="mission_grid">
                    {missions.length > 0 ? (
                        missions.map((mission) => {

                            const isSelected = selectedMissionId === mission.id;

                            return(
                                <div 
                                    key={mission.id} 
                                    className={`mission_card ${isSelected ? 'selected' : ''}`}
                                    onClick={()=>cardSelectHandler(mission.id)}
                                    style={{cursor:'pointer'}}
                                    >
                                <div className="card_header">
                                    <span className="mission_date">{mission.date}</span>
                                    <button onClick={(e) => deleteMissionHandler(mission.id,e)} className="delete_btn">×</button>
                                </div>
                                <p className="card_text">{mission.text}</p>

                                {isSelected &&(
                                    <div className="card_zone_section" onClick={(e)=>e.stopPropagation()}>
                                        <h4>미션 구역 설정</h4>

                                        <div className="zone_badge_list">
                                            {mission.zones && mission.zones.length > 0 ? (
                                                mission.zones.map(zone => (
                                                    <span className="zone_badge" key={zone.zoneId}>
                                                        {zone.name} {zone.operator ? `(${zone.operator})` : '(대기)'}
                                                        <button 
                                                                type="button" 
                                                                onClick={() => deleteZoneHandler(mission.id, zone.zoneId)}
                                                                className="zone_delete_mini_btn"
                                                            >
                                                                ×
                                                            </button>
                                                    </span>
                                                ))
                                            ):(
                                                <p className="no_zone_text">설정된 구역이 없습니다.</p>
                                            )}
                                        </div>

                                        <form onSubmit={(e)=>{
                                            e.preventDefault();
                                            addZoneHandler(mission.id, e.target.zoneInput.value);
                                            e.target.zoneInput.value = "";
                                        }} className='zone_add_form'>
                                            <input
                                                type='text'
                                                name='zoneInput'
                                                placeholder='예 : A구역 지하 1층 외곽 로비'
                                                className='zone_input'
                                            />
                                            <button type='submit' className='zone_add_btn'>설정</button>
                                        </form>
                                    </div>
                                )}
                                <div className="card_footer">
                                    <span className="status_badge">
                                        {mission.zones.length > 0 ? `구역 ${mission.zones.length}개 설정됨` : "구역 설정 대기"}
                                    </span>
                                </div>
                            </div>
                            );         
                        })
                    ) : (
                        <div className="no_mission">등록된 미션이 없습니다.</div>
                    )}
                </div>
            </div>
        </div>
    );
}

export default MissionAdd;