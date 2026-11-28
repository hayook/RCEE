import Loader from './Loader';
import NetworkError from './NetworkError'
import Languages from './Languages';
import { connect } from 'react-redux'; 
import { ACTIONS } from './actions'; 

const POLLING_DURATION_MS = 1000;
const POLLING_RETRIES = 30;

function Input({ dispatch, userLanguage, isLoading, networkError }) {

    const handleValue = ({ target }) => {
        dispatch({ type: ACTIONS.SET_USER_LANGUAGE, payload: {...userLanguage, userCode: target.value}});
    }

    const handleRun = async () => {
        dispatch({ type: ACTIONS.SET_COMPILING, payload: true});
        try {
            const response = await fetch('http://localhost:5000/run', {
                method: 'POST',
                headers: {
                    'Content-type': 'application/json;charset=utf-8',
                },
				body: JSON.stringify({ lang: userLanguage.name, code: userLanguage.userCode })
            });
            const { jobId } = await response.json();

			let retries = POLLING_RETRIES;
            const intervalId = setInterval(async () => {
                try {
                    const res = await fetch(`http://localhost:5000/result/${jobId}`);
                    if (res.status === 200) {
                        clearInterval(intervalId);
                        const result = await res.json();
                        dispatch({ type: ACTIONS.SET_USER_OUTPUT, payload: result.output || result.error });
                        dispatch({ type: ACTIONS.SET_COMPILING, payload: false });
                    } else if (res.status !== 202 || retries-- <= 0) {
                        throw new Error();
                    }
                } catch (err) {
                    clearInterval(intervalId);
                    dispatch({ type: ACTIONS.SET_USER_OUTPUT, payload: 'Network Error' });
                    dispatch({ type: ACTIONS.SET_COMPILING, payload: false });
                }
            }, POLLING_DURATION_MS);
        } catch (err) {
            dispatch({ type: ACTIONS.SET_USER_OUTPUT, payload: 'Network Error'});   
            dispatch({ type: ACTIONS.SET_COMPILING, payload: false});
        }
    }

    return (
        <div className="input">
            {
                isLoading ? <Loader /> :
                    networkError ? <NetworkError /> :
                        <>
                            <Languages />
                            <textarea className="code" autoFocus onChange={handleValue} value={userLanguage.userCode}></textarea>
                            <button className="runCode" onClick={handleRun}>Run</button>
                        </>
            }
        </div>
    )
}

const mapStateToProps = (state) => {
    const { isLoading, networkError, userLanguage } = state; 
    return { isLoading, userLanguage, networkError}; 
}; 
export default connect(mapStateToProps)(Input); 

